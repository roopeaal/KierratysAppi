import { expect, it } from "vitest";
import { publisherPage } from "./publisher-page";

it("accepts canonical public publisher pages, not credentials, placeholders, or redirects encoded in a query", () => {
  expect(publisherPage("https://developer.apple.com/support/")).toBe(
    "https://developer.apple.com/support/",
  );
  for (const url of [
    null,
    "",
    "https://example.com/privacy",
    "https://127.0.0.1/p",
    "https://host.local/p",
    "https://user@hsy.fi/x",
    "http://hsy.fi/x",
    "https://hsy.fi/../x",
    "https://hsy.fi/p?next=elsewhere",
  ])
    expect(publisherPage(url)).toBeUndefined();
});
