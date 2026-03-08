import { Request, Response, NextFunction } from "express";
export interface AuthUser {
    id: string;
    username: string;
    email: string;
    isStaff: boolean;
    isSuperuser: boolean;
    isActive: boolean;
    emailVerified: boolean;
}
declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}
export declare function requireAuth(req: Request, res: Response, next: NextFunction): void;
export declare function loadUser(req: Request, res: Response, next: NextFunction): Promise<void>;
export declare function requireStaff(req: Request, res: Response, next: NextFunction): void;
export declare function requireSuperuser(req: Request, res: Response, next: NextFunction): void;
export declare function optionalAuth(req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=auth.d.ts.map