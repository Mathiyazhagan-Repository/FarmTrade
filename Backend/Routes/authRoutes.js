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


const router= express.Router();

router.post('/register',register)

router.post('/login',login)

router.post('/forgot-password', forgotPassword)

router.post('/reset-password', resetPassword)

router.get('/me',protect,getMe)

router.put('/me',protect,updateMe)

router.post('/me/avatar', protect, uploadImage('image'), updateProfileImage);

router.put('/change-password', protect, changePassword);

router.post('/logout', protect, logout);

router.post('/seller-applications', protect, submitSellerApplication);

router.get('/seller-applications', protect, authorize('admin'), getSellerApplications);

router.patch('/seller-applications/:userId', protect, authorize('admin'), reviewSellerApplication);

export default router;