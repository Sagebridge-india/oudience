import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_LICENSE_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const allowedImageMimeTypes = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

const allowedImageExtensions = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".avif",
];

function getCleanString(value: FormDataEntryValue | null) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function getSafeImageExtension(fileName: string, mimeType: string) {
  const originalExtension = path.extname(fileName).toLowerCase();

  if (allowedImageExtensions.includes(originalExtension)) {
    return originalExtension;
  }

  if (mimeType === "image/jpeg" || mimeType === "image/jpg") return ".jpg";
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/gif") return ".gif";
  if (mimeType === "image/avif") return ".avif";

  return "";
}

function isPdfFile(file: File) {
  const fileName = file.name || "";
  const fileType = file.type || "";
  const extension = path.extname(fileName).toLowerCase();

  return (
    extension === ".pdf" &&
    (fileType === "application/pdf" ||
      fileType === "application/octet-stream" ||
      fileType === "")
  );
}

function isVendorLicenseUpload(formData: FormData, files: File[]) {
  const purpose = getCleanString(formData.get("purpose")).toLowerCase();
  const uploadType = getCleanString(formData.get("uploadType")).toLowerCase();
  const folder = getCleanString(formData.get("folder")).toLowerCase();

  const licenseFiles = formData
    .getAll("licenseFile")
    .filter((item) => typeof item !== "string");

  if (
    purpose === "vendor-license" ||
    purpose === "license" ||
    uploadType === "vendor-license" ||
    uploadType === "license" ||
    folder === "vendor-license" ||
    folder === "licenses"
  ) {
    return true;
  }

  if (licenseFiles.length > 0) {
    return true;
  }

  return files.some((file) => isPdfFile(file));
}

async function saveVendorLicenseFiles(files: File[]) {
  const uploadDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    "vendors",
    "licenses"
  );

  await mkdir(uploadDir, { recursive: true });

  const uploadedUrls: string[] = [];

  for (const file of files) {
    const fileName = file.name || "vendor-license.pdf";
    const fileSize = file.size || 0;

    if (!isPdfFile(file)) {
      return {
        success: false,
        status: 400,
        message:
          "Unsupported license document type. Please upload a valid PDF file.",
        urls: [],
      };
    }

    if (fileSize > MAX_LICENSE_FILE_SIZE) {
      return {
        success: false,
        status: 400,
        message: `License document "${fileName}" is too large. Maximum allowed size is 5MB.`,
        urls: [],
      };
    }

    const uniqueFileName = `vendor-license-${randomUUID()}.pdf`;
    const filePath = path.join(uploadDir, uniqueFileName);

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    await writeFile(filePath, buffer);

    uploadedUrls.push(`/uploads/vendors/licenses/${uniqueFileName}`);
  }

  return {
    success: true,
    status: 200,
    message: "License document uploaded successfully.",
    urls: uploadedUrls,
  };
}

async function saveImageFiles(files: File[]) {
  const uploadDir = path.join(process.cwd(), "public", "uploads", "products");
  await mkdir(uploadDir, { recursive: true });

  const uploadedUrls: string[] = [];

  for (const file of files) {
    const fileName = file.name || "uploaded-image";
    const fileType = file.type || "";
    const fileSize = file.size || 0;

    const extension = getSafeImageExtension(fileName, fileType);

    if (!extension) {
      return {
        success: false,
        status: 400,
        message: `Unsupported image type: ${
          fileType || fileName
        }. Please upload JPG, PNG, WEBP, GIF or AVIF image.`,
        urls: [],
      };
    }

    if (fileType && !allowedImageMimeTypes.includes(fileType)) {
      return {
        success: false,
        status: 400,
        message: `Unsupported image type: ${fileType}. Please upload JPG, PNG, WEBP, GIF or AVIF image.`,
        urls: [],
      };
    }

    if (fileSize > MAX_IMAGE_FILE_SIZE) {
      return {
        success: false,
        status: 400,
        message: `Image "${fileName}" is too large. Maximum allowed size is 10MB.`,
        urls: [],
      };
    }

    const uniqueFileName = `${randomUUID()}${extension}`;
    const filePath = path.join(uploadDir, uniqueFileName);

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    await writeFile(filePath, buffer);

    uploadedUrls.push(`/uploads/products/${uniqueFileName}`);
  }

  return {
    success: true,
    status: 200,
    message: "Images uploaded successfully.",
    urls: uploadedUrls,
  };
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const filesFromFiles = formData.getAll("files");
    const filesFromFile = formData.getAll("file");
    const filesFromImage = formData.getAll("image");
    const filesFromLicenseFile = formData.getAll("licenseFile");

    const allFiles = [
      ...filesFromFiles,
      ...filesFromFile,
      ...filesFromImage,
      ...filesFromLicenseFile,
    ].filter((item) => typeof item !== "string") as File[];

    if (allFiles.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No file received. Please select a file and try again.",
        },
        { status: 400 }
      );
    }

    const shouldUploadVendorLicense = isVendorLicenseUpload(formData, allFiles);

    if (shouldUploadVendorLicense) {
      const uploadResult = await saveVendorLicenseFiles(allFiles);

      return NextResponse.json(
        {
          success: uploadResult.success,
          message: uploadResult.message,
          url: uploadResult.urls[0] || null,
          urls: uploadResult.urls,
        },
        { status: uploadResult.status }
      );
    }

    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please login first.",
        },
        { status: 401 }
      );
    }

    if (user.role !== "VENDOR" && user.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          message: "Only vendors can upload images.",
        },
        { status: 403 }
      );
    }

    const uploadResult = await saveImageFiles(allFiles);

    return NextResponse.json(
      {
        success: uploadResult.success,
        message: uploadResult.message,
        url: uploadResult.urls[0] || null,
        urls: uploadResult.urls,
      },
      { status: uploadResult.status }
    );
  } catch (error) {
    console.error("UPLOAD_FILE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "File upload failed.",
      },
      { status: 500 }
    );
  }
}