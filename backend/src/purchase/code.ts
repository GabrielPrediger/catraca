// Alfabeto sem 0/O/1/I para evitar confusão visual no check-in manual.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function gerarCodigo(tamanho = 8): string {
  let out = '';
  for (let i = 0; i < tamanho; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}
