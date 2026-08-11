import User from "../Models/User.js";
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const existingUser = await User.findOne({ email })

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "User already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            password: hashedPassword
        })

        res.status(201).json({
            success: true,
            message: "User Registered Successfully"
        });
    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}

export const login = async (req, res) => {

    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const isMatch =await bcrypt.compare(password, user.password)

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid Password"
            });
        }

        const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1d" })
        res.status(200).json({
            success: true,
            message: "Login Successful",
            token,
            role:user.role,
            name:user.name
        });
    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}

export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password')
        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}
export const updateMe = async (req, res)=>{
    try{
        const{name, email}=req.body
        const user = await User.findById(req.user.id)

        if(!user){
            return res.status(404).json({
                success:false,
                message:"User not found"
            })
        }
        user.name=name;
        user.email=email;

        const updatedUser = await user.save();
        
        res.status(200).json({
            success: true,
            message:"Profile updated successfully",
            data: {
                id: updatedUser._id,
                name: updatedUser.name,
                email: updatedUser.email,
                role: updatedUser.role
            }
        });
    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect"
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    user.password = hashedPassword;

    await user.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully"
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
