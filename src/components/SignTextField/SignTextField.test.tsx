import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import SignTextField from "./SignTextField";

function renderField() {
  const [text, setText] = createSignal("");

  render(() => (
    <SignTextField changeValue={setText} testId="sign-text" value={text()} />
  ));

  return { field: screen.getByTestId<HTMLInputElement>("sign-text"), text };
}

describe("<SignTextField />", () => {
  it("does not take a character that the font does not have when the user types it", () => {
    const { field, text } = renderField();

    fireEvent.input(field, { target: { value: "Melons" } });
    fireEvent.input(field, { target: { value: "Melonsé" } });

    expect(text()).toBe("Melons");
    expect(field.value).toBe("Melons");
  });

  it("takes only the characters of the font from a paste", () => {
    const { field, text } = renderField();

    fireEvent.input(field, {
      inputType: "insertFromPaste",
      target: { value: "Fresh ☕ & Crème" },
    });

    expect(text()).toBe("Fresh  & Crme");
    expect(field.value).toBe("Fresh  & Crme");
  });

  it("takes 60 characters, as the text of a Text Sign", () => {
    expect(renderField().field.maxLength).toBe(60);
  });
});
