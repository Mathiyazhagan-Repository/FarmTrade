import express from 'express'
import { changePassword, getMe, login, register, updateMe } from '../Controllers/authController.js';
import { protect } from '../Middlware/authMiddleware.js';


const router= express.Router();

router.post('/register',register)

router.post('/login',login)

router.get('/me',protect,getMe)

router.put('/me',protect,updateMe)

router.put('/change-password', protect, changePassword);

export default router;