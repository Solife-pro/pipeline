import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Input } from "./input";
import { Select } from "./select";
import { Textarea } from "./textarea";

it("préserve les attributs natifs, options et classes", () => {
  const html = renderToStaticMarkup(<form><Input name="nom" required defaultValue="Camille" className="rounded-md px-2" /><Select name="etape" defaultValue="Contacté" className="custom"><option>À contacter</option><option>Contacté</option></Select><Textarea name="notes" rows={3} defaultValue="Bonjour" className="notes" /></form>);
  expect(html).toMatch(/<input[^>]*required=""/);
  expect(html).toContain('name="nom"');
  expect(html).toContain('value="Camille"');
  expect(html).toContain('selected=""');
  expect(html).toContain('rows="3"');
  expect(html).toContain('>Bonjour</textarea>');
  expect(html).toContain('rounded-md');
  expect(html).not.toContain('rounded-lg');
  expect(html).toContain('px-2');
  expect(html).not.toContain('px-3');
  expect(html).toContain('class="custom"');
  expect(html).toContain('class="notes"');
});

it("transmet les gestionnaires aux éléments natifs", () => {
  const onChange = vi.fn();
  expect(Input({ onChange }).props.onChange).toBe(onChange);
  expect(Select({ onChange }).props.onChange).toBe(onChange);
  expect(Textarea({ onChange }).props.onChange).toBe(onChange);
});
