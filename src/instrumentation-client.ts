import { z } from "zod";

// A CSP não libera 'unsafe-eval'. O Zod 4 testa `Function("")` antes de compilar os validadores,
// e o teste sozinho já conta como violação; sem o JIT ele nem tenta.
z.config({ jitless: true });
