require 'json'
require 'digest'
require 'fileutils'

# Offline, allowlisted inputs only. Never copy a prior app, its signature, or its
# old vocabulary. The latter is supplied by this checkout, not the asset cache.
module StoreVisionAssets
  def self.inputs(root)
    JSON.parse(File.read(File.join(root, 'store-assets.json')))
  end

  def self.verify_file!(root, name, sha)
    file = File.join(root, name)
    unless File.file?(file) && File.realpath(file) == file && Digest::SHA256.file(file).hexdigest == sha
      raise "Missing, linked or mismatched iOS store resource: #{name}"
    end
  end

  def self.check!(root)
    pins = inputs(root)
    pins.each { |name, sha| verify_file!(root, name, sha) }
    # Directories included whole by CocoaPods must contain no other payload.
    %w[SiglipCandidateAssets/vision-int8-block32.mlmodelc SiglipCandidateAssets/Notices JpegDecoderAssets/TurboJPEG.xcframework].each do |folder|
      Dir.glob(File.join(root, folder, '**', '*'), File::FNM_DOTMATCH).each do |entry|
        next if ['.', '..'].include?(File.basename(entry))
        raise 'Linked iOS store resource' if File.symlink?(entry)
        next if File.directory?(entry)
        raise "Unexpected iOS store resource: #{File.basename(entry)}" unless pins.key?(entry.delete_prefix(root + '/'))
      end
    end
  end

  def self.check_app!(root, app)
    raise 'Expected an uncompressed .app' unless app.end_with?('.app') && File.directory?(app)
    raise 'Unexpected QA bundle in app' unless Dir.glob(File.join(app, '**/KierratysMemoryProbeAssets.bundle')).empty?
    raise 'No bundled JavaScript found' unless File.file?(File.join(app, 'main.jsbundle')) && File.size?(File.join(app, 'main.jsbundle'))
    pins = inputs(root)
    pins.each do |name, sha|
      target = case name
               when %r{^SiglipCandidateAssets/vision-} then 'KierratysSiglipCandidates.bundle/' + name.split('/', 2).last
               when %r{^ObjectVocabulary/}, %r{^SiglipCandidateAssets/Notices/} then 'KierratysSiglipCandidates.bundle/' + File.basename(name)
               when 'JpegDecoderAssets/LICENSE.md', 'JpegDecoderAssets/README.ijg' then 'KierratysJpegDecoderNotices.bundle/' + File.basename(name)
               end
      verify_file!(app, target, sha) if target
    end
    %w[KierratysLocalVisionPrivacy.bundle/PrivacyInfo.xcprivacy KierratysLocalVisionModels.bundle/apple-weights-2024.txt].each do |name|
      path = File.join(app, name)
      raise "Missing privacy or licence notice: #{name}" unless File.file?(path) && File.realpath(path) == path && File.size?(path)
    end
  end

  def self.stage!(root, source)
    pins = inputs(root)
    missing = []
    pins.each do |name, sha|
      if name.start_with?('ObjectVocabulary/') || File.exist?(File.join(root, name))
        verify_file!(root, name, sha)
      else
        verify_file!(source, name, sha)
        missing << name
      end
    end
    missing.each do |name|
      dest = File.join(root, name)
      dir = root
      name.split('/')[0...-1].each do |part|
        dir = File.join(dir, part)
        Dir.mkdir(dir) unless File.exist?(dir)
        raise 'Unsafe store resource directory' unless File.directory?(dir) && File.realpath(dir) == dir
      end
      File.open(dest, File::WRONLY | File::CREAT | File::EXCL, 0644) do |out|
        File.open(File.join(source, name), 'rb') { |input| IO.copy_stream(input, out) }
      end
    end
    check!(root)
  end
end

if $PROGRAM_NAME == __FILE__
  root = File.realpath(__dir__)
  if ARGV.length == 2 && ARGV.first == '--app'
    StoreVisionAssets.check_app!(root, File.realpath(ARGV.last))
    puts 'Verified bundled JS presence and pinned recognition resources; not a signature or device test.'
    exit
  elsif ARGV.length == 2 && ARGV.first == '--from'
    StoreVisionAssets.stage!(root, File.realpath(ARGV.last))
  elsif ARGV == ['--check']
    StoreVisionAssets.check!(root)
  else
    abort 'Use --check, --from /path/to/previously-verified-local-vision/ios or --app /path/to/KeepItGreen.app'
  end
  puts 'Verified store model, current vocabulary, decoder slices, headers and notices (not a built app).'
end
