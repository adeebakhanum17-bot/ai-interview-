import jwt from "jsonwebtoken"


const isAuth = async (req,res,next) => {
    try {
        const authorization = req.headers.authorization || "";
        const bearerToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
        const token = bearerToken || req.cookies?.token;

        if(!token){
            return res.status(401).json({message:"Authentication is required."})
        }
        const verifyToken = jwt.verify(token , process.env.JWT_SECRET)
        req.userId = verifyToken.userId

        next()
    } catch (error) {
        return res.status(401).json({message:"The login session is invalid or has expired."})
    }
    
}

export default isAuth
