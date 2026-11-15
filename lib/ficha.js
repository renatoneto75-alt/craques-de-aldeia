import crypto from 'node:crypto';
// Link pessoal para o atleta preencher a própria ficha: /ficha.html?j=<id do jogador>&t=<assinatura>
// A assinatura usa um segredo do servidor (FICHA_SEGREDO, ou o token do banco), então ninguém forja o link de outro.
const SEG = process.env.FICHA_SEGREDO || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const assinaFicha = (id) => crypto.createHmac('sha256', 'ficha|' + SEG).update(String(id)).digest('base64url').slice(0, 24);
export function confereFicha(id, t) {
  const a = assinaFicha(id), b = String(t || '');
  return SEG && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
export const CAMPOS = ['celular', 'cpf', 'email', 'estadoCivil', 'endereco', 'cidade', 'cep', 'emNome', 'emParentesco', 'emTel',
  'plano', 'carteirinha', 'sangue', 'alergias', 'condicoes', 'remedios', 'hospital'];
export const OBRIGATORIOS = ['celular', 'cpf', 'email', 'estadoCivil', 'endereco', 'emNome', 'emTel'];
