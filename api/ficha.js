import { redis, chave } from '../lib/db.js';
import { quem } from '../lib/auth.js';
import { assinaFicha, confereFicha, CAMPOS, OBRIGATORIOS } from '../lib/ficha.js';

const corpo = (req) => (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {});
const idOk = (id) => /^[\w\-.:@+~]{1,200}$/.test(String(id || ''));

// GET  ?link=<id>      → (administrador) gera o link pessoal do atleta
// GET  ?j=<id>&t=<sig> → o atleta abre a própria ficha (nome + dados já preenchidos)
// POST { j, t, ficha, autorizo } → o atleta salva a própria ficha
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET' && req.query.link) {
      const q = await quem(req);
      if (q?.role !== 'admin') return res.status(403).json({ erro: 'Só administradores geram o link.' });
      const id = String(req.query.link);
      if (!idOk(id)) return res.status(400).json({ erro: 'Atleta inválido.' });
      return res.status(200).json({ link: `/ficha.html?j=${encodeURIComponent(id)}&t=${assinaFicha(id)}` });
    }
    const { j, t } = req.method === 'GET' ? req.query : corpo(req);
    if (!idOk(j) || !confereFicha(j, t)) return res.status(403).json({ erro: 'Link inválido. Peça um novo à diretoria.' });
    const jog = await redis('HGET', chave('jogadores'), j);
    if (!jog) return res.status(404).json({ erro: 'Atleta não encontrado.' });
    const nome = JSON.parse(jog).nome;
    if (req.method === 'GET') {
      const f = await redis('HGET', chave('fichas'), j);
      return res.status(200).json({ nome, ficha: f ? JSON.parse(f) : null });
    }
    if (req.method !== 'POST') return res.status(405).end();
    const b = corpo(req);
    if (!b.autorizo) return res.status(400).json({ erro: 'Marque a autorização para salvar.' });
    const f = {};
    for (const k of CAMPOS) { const v = String((b.ficha || {})[k] ?? '').trim().slice(0, 200); if (v) f[k] = v; }
    const falta = OBRIGATORIOS.filter((k) => !f[k]);
    if (falta.length) return res.status(400).json({ erro: 'Preencha os campos obrigatórios (*).', falta });
    if ((f.cpf || '').replace(/\D/g, '').length !== 11) return res.status(400).json({ erro: 'CPF precisa ter 11 números.', falta: ['cpf'] });
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return res.status(400).json({ erro: 'E-mail inválido.', falta: ['email'] });
    const antigo = await redis('HGET', chave('fichas'), j);
    const agora = new Date().toISOString();
    f.consentimento = (antigo && JSON.parse(antigo).consentimento) || agora;
    f.atualizado = agora; f.origem = 'atleta';
    await redis('HSET', chave('fichas'), j, JSON.stringify(f));
    res.status(200).json({ ok: true, nome });
  } catch (e) {
    res.status(500).json({ erro: 'Não consegui salvar agora. Tente de novo.' });
  }
}
