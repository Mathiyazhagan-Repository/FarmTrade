import jwt from 'jsonwebtoken'

export const protect = (req,res,next)=>{
    try{
        const authHeader= req.headers.authorization;

        if(! authHeader || ! authHeader.startsWith('Bearer')){
            return res.status(401).json({
                success: false,
                message: "No token provided"
            });
        }
        const token= authHeader.split(" ")[1];
        const decoded=jwt.verify(token, process.env.JWT_SECRET)
        
        console.log("decoded token", decoded);
        

        req.user=decoded;
        
        next();
    }catch(error){
        return res.status(401).json({
            success: false,
            message: "Invalid Token"
        });
    }
}

export const authorize= (...roles)=>{
    return(req,res,next)=>{

        console.log('user role:', req.user.role);
        console.log('allowed roles :',roles);
        
        if(! roles.includes(req.user.role)){
            return res.status(403).json({
                success:false,
                message:"Access Denied"
            })
        }
        next();
    }
}