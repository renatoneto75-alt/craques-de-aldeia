import { redis, COLECOES, chave } from '../lib/db.js';
import { isAdmin } from '../lib/auth.js';

// Backup completo (só administradores): todas as coleções + as fotos usadas pelos jogadores.
// Mesmo formato do /importar.html, então serve para restaurar ou levar os dados para outro lugar.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!(await isAdmin(req))) return res.status(403).json({ erro: 'Só administradores.' });
  try {
    const colecoes = {};
    for (const c of COLECOES) {
      const flat = (await redis('HGETALL', chave(c))) || [];
      const docs = {};
      for (let i = 0; i < flat.length; i += 2) docs[flat[i]] = JSON.parse(flat[i + 1]);
      colecoes[c] = docs;
    }
    const fotos = {};
    for (const j of Object.values(colecoes.jogadores || {})) {
      if (!j.foto || fotos[j.foto] || !/^[a-f0-9]{8,64}$/.test(j.foto)) continue;
      const v = await redis('GET', 'foto:' + j.foto);
      if (v) fotos[j.foto] = JSON.parse(v);
    }
    res.status(200).json({ exportado: new Date().toISOString(), colecoes, fotos });
  } catch (e) {
    res.status(500).json({ erro: e.message || 'Erro ao exportar.' });
  }
}
