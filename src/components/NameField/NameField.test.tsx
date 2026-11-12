import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import NameField from "./NameField";

function renderField(maxLength?: number) {
  const [value, setValue] = createSignal("A name that is wider than the box");

  const result = render(() => (
    <NameField
      changeValue={setValue}
      label="Name"
      maxLength={maxLength}
      testId="name-field"
      value={value()}
    />
  ));

  return { ...result, value };
}

function input() {
  return screen.getByTestId<HTMLInputElement>("name-field");
}

function scrollInput(scrollLeft: number) {
  Object.defineProperty(input(), "scrollLeft", {
    configurable: true,
    value: scrollLeft,
  });
}

function textOffset(container: HTMLElement) {
  return container.querySelector<HTMLElement>(".NameField--text > div")?.style
    .transform;
}

describe("<NameField />", () => {
  it("moves the text left with the input when the input scrolls to the caret", () => {
    const { container } = renderField();

    expect(textOffset(container)).toBe("translateX(0px)");

    scrollInput(40);
    fireEvent.scroll(input());

    expect(textOffset(container)).toBe("translateX(-40px)");

    scrollInput(0);
    fireEvent.scroll(input());

    expect(textOffset(container)).toBe("translateX(0px)");
  });

  it("moves the text with the input while the user types", () => {
    const { container, value } = renderField();

    scrollInput(48);
    fireEvent.input(input(), { target: { value: `${value()} and more` } });

    expect(value()).toBe("A name that is wider than the box and more");
    expect(textOffset(container)).toBe("translateX(-48px)");
  });

  it("has no length limit with no maxLength", () => {
    renderField();

    expect(input().hasAttribute("maxlength")).toBe(false);
  });

  it("limits the length to maxLength", () => {
    renderField(48);

    expect(input().maxLength).toBe(48);
  });

  it("keeps the characters that the font does not have with no fontCharactersOnly", () => {
    const { value } = renderField();

    fireEvent.input(input(), { target: { value: "Café 🌾" } });

    expect(value()).toBe("Café 🌾");
  });
});

function renderFontField() {
  const changeValue = vi.fn<(value: string) => void>();

  render(() => (
    <NameField
      changeValue={changeValue}
      fontCharactersOnly
      label="Sign text"
      testId="name-field"
      value="Melons"
    />
  ));

  return changeValue;
}

function typeInto(value: string, caret: number, init: InputEventInit = {}) {
  input().value = value;
  input().setSelectionRange(caret, caret);
  fireEvent.input(input(), init);
}

describe("<NameField fontCharactersOnly />", () => {
  it.each([
    ["an accented letter", "Melonsé", "Melons"],
    ["an emoji", "Melons🌾", "Melons"],
    ["a letter of another alphabet", "MelonsЖ", "Melons"],
    ["a tab", "Melons\t", "Melons"],
  ])("does not take %s that the user types", (_, typed, kept) => {
    const changeValue = renderFontField();

    typeInto(typed, typed.length);

    expect(changeValue).toHaveBeenLastCalledWith(kept);
    expect(input().value).toBe(kept);
    expect(input().selectionStart).toBe(kept.length);
  });

  it("takes only the characters of the font from a paste, with the caret after the pasted ones", () => {
    const changeValue = renderFontField();

    typeInto("Café ☕ menu Melons", 12, { inputType: "insertFromPaste" });

    expect(changeValue).toHaveBeenLastCalledWith("Caf  menu Melons");
    expect(input().value).toBe("Caf  menu Melons");
    expect(input().selectionStart).toBe(10);
  });

  it("waits for the end of an IME composition, and then takes out the characters that the font does not have", () => {
    const changeValue = renderFontField();

    typeInto("Melons´", 7, { isComposing: true });

    expect(changeValue).not.toHaveBeenCalled();

    input().value = "Melonsé";
    fireEvent.compositionEnd(input());

    expect(changeValue).toHaveBeenLastCalledWith("Melons");
    expect(input().value).toBe("Melons");
  });
});
