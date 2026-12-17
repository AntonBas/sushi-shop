const UPLOAD_SEGMENT = "/image/upload/";

function isCloudinary(url: string): boolean {
  return url.includes("res.cloudinary.com") && url.includes(UPLOAD_SEGMENT);
}

export function optimizedImage(url: string, width: number): string {
  return isCloudinary(url)
    ? url.replace(
        UPLOAD_SEGMENT,
        `${UPLOAD_SEGMENT}f_auto,q_auto,c_limit,w_${width}/`,
      )
    : url;
}

export function imageSet(url: string, widths: number[]): string | undefined {
  return isCloudinary(url)
    ? widths
        .map((width) => `${optimizedImage(url, width)} ${width}w`)
        .join(", ")
    : undefined;
}
