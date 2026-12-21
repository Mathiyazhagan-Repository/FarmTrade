import jwt from 'jsonwebtoken'
import AuthSession from '../Models/AuthSession.js'
import User from '../Models/User.js'

const invalidSession = (res, message = "Your session is invalid or has expired. Sign in again.") =>
    res.status(401).json({
        success: false,
        code: "SESSION_INVALID",
        message
    });

export const protect = async (req,res,next)=>{
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return invalidSession(res, "Authentication required.");
    }

    const token = authHeader.slice(7).trim();
    if (!token || !process.env.JWT_SECRET) {
        return invalidSession(res);
    }

    let decoded;
    try{
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return invalidSession(res);
    }

    if (!decoded.sub || !decoded.jti) {
        return invalidSession(res);
    }

    const session = await AuthSession.findOne({
        userId: decoded.sub,
        tokenId: decoded.jti,
        revokedAt: null,
        expiresAt: { $gt: new Date() }
    });
    if (!session) {
        return invalidSession(res);
    }

    const user = await User.findById(decoded.sub).select('_id role');
    if (!user) {
        return invalidSession(res, "Your account is no longer available.");
    }

    req.user = {
        id: user._id.toString(),
        role: user.role,
        sessionId: decoded.jti
    };
    return next();
}

export const authorize= (...roles)=>{
    return(req,res,next)=>{
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success:false,
                message:"You do not have permission to perform this action."
            })
        }
        return next();
    }
}