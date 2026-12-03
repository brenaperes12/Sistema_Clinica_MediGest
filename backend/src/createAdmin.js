import dotenv from 'dotenv';import bcrypt from 'bcryptjs';import {pool} from './db.js';
dotenv.config();
const email=process.env.ADMIN_EMAIL;const senha=process.env.ADMIN_PASSWORD;const nome=process.env.ADMIN_NAME||'Administrador MediGest';
if(!email||!senha||senha.length<8){console.error('Defina ADMIN_EMAIL e ADMIN_PASSWORD (mínimo 8 caracteres) no backend/.env');process.exit(1)}
try{const hash=await bcrypt.hash(senha,12);await pool.query(`INSERT INTO usuarios(nome,email,senha_hash,perfil) VALUES($1,$2,$3,'admin') ON CONFLICT(email) DO UPDATE SET nome=EXCLUDED.nome,senha_hash=EXCLUDED.senha_hash,perfil='admin',ativo=true`,[nome,email,hash]);console.log(`Administrador criado/atualizado: ${email}`)}catch(e){console.error(e)}finally{await pool.end()}
