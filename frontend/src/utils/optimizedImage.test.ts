import { describe, expect, it } from "vitest";
import { imageSet, optimizedImage } from "./optimizedImage";

const stored = "https://res.cloudinary.com/demo/image/upload/v1/products/a.png";

describe("optimizedImage", () => {
  it("asks Cloudinary for a smaller copy in a modern format", () => {
    expect(optimizedImage(stored, 480)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_480/v1/products/a.png",
    );
  });

  it("leaves other addresses as they are", () => {
    expect(optimizedImage("/uploads/a.png", 480)).toBe("/uploads/a.png");
    expect(imageSet("/placeholder.svg", [320])).toBeUndefined();
  });

  it("lists every width for the browser to choose from", () => {
    expect(imageSet(stored, [320, 640])).toContain(
      "w_640/v1/products/a.png 640w",
    );
  });
});
