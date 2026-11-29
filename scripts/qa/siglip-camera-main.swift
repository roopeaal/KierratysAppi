import Foundation
import ImageIO

final class CameraQAResult: @unchecked Sendable {
  private let lock = NSLock()
  private var value: Result<String, LocalVisionFailure>?
  let ready = DispatchSemaphore(value: 0)
  func receive(_ result: Result<String, LocalVisionFailure>) { lock.lock(); value = result; lock.unlock(); ready.signal() }
  func get() throws -> String { lock.lock(); defer { lock.unlock() }; return try value!.get() }
}
@main struct SiglipCameraQA {
  static func main() throws {
    let args = CommandLine.arguments
    if args.count == 2 && args[1] == "gray-jpeg" {
      // Constant mid-gray 8x8, 8-bit one-channel JPEG, with no embedded ICC.
      guard #available(macOS 15.0, *), let bytes = Data(base64Encoded: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/wAALCAAIAAgBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/ACv/2Q==") else { throw LocalVisionFailure.invalidImage }
      let rgb = try SiglipImageEncoder.preprocess(imageData: bytes)
      guard rgb.count == 3 * 224 * 224,
        rgb.allSatisfy({ abs($0 - (Float(128.0 / 255.0) * 2 - 1)) < 0.000001 }) else { throw LocalVisionFailure.failed }
      print("PASS: monochrome JPEG -> 224x224 equal normalized RGB channels")
    } else if args.count == 2 && args[1] == "lifecycle" {
      guard let a = LocalVisionEngine.readinessLifecycleSelfTest(), let b = LocalVisionEngine.recognitionLifecycleSelfTest(),
        let c = LocalVisionEngine.referencePortLifecycleSelfTest(), let d = LocalVisionEngine.objectCandidateLifecycleSelfTest() else { throw LocalVisionFailure.failed }
      print(try String(data: JSONSerialization.data(withJSONObject: a + b + c + d), encoding: .utf8)!)
    } else if args.count == 4 && args[1] == "jpeg" {
      let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: args[2]) as CFURL, nil)!
      let image = CGImageSourceCreateImageAtIndex(source, 0, nil)!
      let bytes = NSMutableData()
      let out = CGImageDestinationCreateWithData(bytes, "public.jpeg" as CFString, 1, nil)!
      CGImageDestinationAddImage(out, image, [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary)
      guard CGImageDestinationFinalize(out) else { throw LocalVisionFailure.failed }
      try (bytes as Data).write(to: URL(fileURLWithPath: args[3]), options: .withoutOverwriting)
    } else if args.count == 5 && args[1] == "recognize" {
      try Data("started".utf8).write(to: URL(fileURLWithPath: args[4] + ".attempt"), options: .withoutOverwriting)
      guard #available(macOS 15.0, *) else { throw LocalVisionFailure.unavailable }
      SiglipObjectPredictor.qaResourceURL = URL(fileURLWithPath: args[2])
      let data = try Data(contentsOf: URL(fileURLWithPath: args[3]))
      let result = CameraQAResult()
      LocalVisionEngine.shared.recognizeObjectCandidates(input: data.base64EncodedString(), requestID: UUID().uuidString, timeoutMs: 12000, completion: result.receive)
      guard result.ready.wait(timeout: .now() + 15) == .success else { throw LocalVisionFailure.timeout }
      do {
        try Data(result.get().utf8).write(to: URL(fileURLWithPath: args[4]), options: .withoutOverwriting)
      } catch let failure as LocalVisionFailure {
        FileHandle.standardError.write(Data("native-unavailable:\(failure.rawValue)\n".utf8))
        exit(65)
      }
    } else { throw LocalVisionFailure.failed }
  }
}
