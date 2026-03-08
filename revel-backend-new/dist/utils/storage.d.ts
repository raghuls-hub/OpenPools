import { S3Client } from "@aws-sdk/client-s3";
export declare const s3: S3Client;
export declare function uploadFile(buffer: Buffer, mimetype: string, folder: string, filename?: string): Promise<string>;
export declare function deleteFile(key: string): Promise<void>;
export declare function getSignedDownloadUrl(key: string, expiresIn?: number): Promise<string>;
export declare function getPublicUrl(key: string): string;
//# sourceMappingURL=storage.d.ts.map