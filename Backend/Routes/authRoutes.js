import express from 'express'
import {
    changePassword,
    forgotPassword,
    getMe,
    getSellerApplications,
    login,
    logout,
    register,
    resetPassword,
    reviewSellerApplication,
    submitSellerApplication,
    updateMe,
    updateProfileImage
} from '../Controllers/authController.js';
import { protect } from '../Middlware/authMiddleware.js';
import { authorize } from '../Middlware/authMiddleware.js';
import { uploadImage } from '../Middlware/uploadMiddleware.js';
import { rateLimit } from 'express-rate-limit';


const router= express.Router();

const createAuthLimiter = (windowMs, limit) => rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many attempts. Try again later."
    }
});

const registrationLimiter = createAuthLimiter(60 * 60 * 1000, 5);
const loginLimiter = createAuthLimiter(15 * 60 * 1000, 10);
const passwordRecoveryLimiter = createAuthLimiter(60 * 60 * 1000, 5);

router.post('/register', registrationLimiter, register)

router.post('/login', loginLimiter, login)

router.post('/forgot-password', passwordRecoveryLimiter, forgotPassword)

router.post('/reset-password', passwordRecoveryLimiter, resetPassword)

router.get('/me',protect,getMe)

router.put('/me',protect,updateMe)

router.post('/me/avatar', protect, uploadImage('image'), updateProfileImage);

router.put('/change-password', protect, changePassword);

router.post('/logout', protect, logout);

router.post('/seller-applications', protect, submitSellerApplication);

router.get('/seller-applications', protect, authorize('admin'), getSellerApplications);

router.patch('/seller-applications/:userId', protect, authorize('admin'), reviewSellerApplication);

export default router;