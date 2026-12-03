import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
const router=Router();
router.post('/login',async(req,res)=>{
 try{
  const {email,senha}=req.body;
  if(!email||!senha) return res.status(400).json({erro:'Informe e-mail e senha.'});
  const {rows}=await pool.query('SELECT id,nome,email,senha_hash,perfil FROM usuarios WHERE lower(email)=lower($1) AND ativo=true',[email]);
  if(!rows[0]||!(await bcrypt.compare(senha,rows[0].senha_hash))) return res.status(401).json({erro:'E-mail ou senha inválidos.'});
  const u=rows[0]; const token=jwt.sign({id:u.id,nome:u.nome,email:u.email,perfil:u.perfil},process.env.JWT_SECRET,{expiresIn:'8h'});
  res.json({token,usuario:{id:u.id,nome:u.nome,email:u.email,perfil:u.perfil}});
 }catch(e){console.error(e);res.status(500).json({erro:'Não foi possível realizar o login.'});}
});
export default router;
