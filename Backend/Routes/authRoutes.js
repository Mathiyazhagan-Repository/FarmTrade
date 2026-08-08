import express from 'express'
import { getMe, login, register } from '../Controllers/authController.js';
import { protect } from '../Middlware/authMiddleware.js';


const router= express.Router();

router.post('/register',register)

router.post('/login',login)

router.get('/me',protect,getMe)

export default router;