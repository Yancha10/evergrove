// Sin desplegar. Ver FILTRO.md
import { atender } from "./nucleo.js";
Deno.serve((req: Request) => atender(req, { env: (k: string) => Deno.env.get(k) }));
