import { Request, Response, NextFunction } from "express";
export declare class AppError extends Error {
    statusCode: number;
    message: string;
    code?: string | undefined;
    details?: unknown | undefined;
    constructor(statusCode: number, message: string, code?: string | undefined, details?: unknown | undefined);
}
export declare class NotFoundError extends AppError {
    constructor(resource?: string);
}
export declare class ForbiddenError extends AppError {
    constructor(message?: string);
}
export declare class ValidationError extends AppError {
    constructor(message?: string, details?: unknown);
}
export declare class ConflictError extends AppError {
    constructor(message?: string);
}
export declare function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void;
export declare function notFoundHandler(_req: Request, res: Response): void;
//# sourceMappingURL=errorHandler.d.ts.map