export { square as sq } from "./shapes.ts";
import Default, { describe as text } from "./shapes.ts";
import * as shapes from "./shapes.ts";
import { sq } from "./index.ts";

text(new Default());
text(new Default(), "m");
[1, 2].map((x) => shapes.square(x) + sq(x));
