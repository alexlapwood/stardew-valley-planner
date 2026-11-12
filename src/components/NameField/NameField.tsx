import "./NameField.css";

import cn from "clsx";
import { createSignal, onMount } from "solid-js";

import { keepFontCharacters } from "../../helpers/bitmapFont";
import BigText from "../BigText/BigText";

interface IProps {
  changeValue: (value: string) => void;
  class?: string;
  fontCharactersOnly?: boolean;
  isSelectedAtStart?: boolean;
  label: string;
  maxLength?: number;
  placeholder?: string;
  submit?: () => void;
  testId: string;
  value: string;
}

export default function NameField(props: IProps) {
  let inputRef: HTMLInputElement | undefined;

  const [scrollLeft, setScrollLeft] = createSignal(0);

  const isPlaceholderShown = () =>
    props.placeholder !== undefined && props.value === "";

  // The bitmap font is drawn over the hidden letters of the input, so it moves
  // with them when the input scrolls to keep the caret in view.
  const followScroll = () => {
    setScrollLeft(inputRef?.scrollLeft ?? 0);
  };

  // The bitmap font has no sprite for some characters, so a field of font
  // characters takes them out of what the user types or pastes before the
  // input shows them, with the caret after the same kept characters.
  const keepFontInput = (input: HTMLInputElement) => {
    const { selectionStart, value } = input;
    const kept = keepFontCharacters(value);

    if (kept !== value) {
      const caret = keepFontCharacters(
        value.slice(0, selectionStart ?? value.length),
      ).length;

      input.value = kept;
      input.setSelectionRange(caret, caret);
    }

    props.changeValue(kept);
  };

  // An IME writes a character in steps, so a field of font characters waits
  // for the end of the composition.
  const changeInput = (input: HTMLInputElement, isComposing: boolean) => {
    if (props.fontCharactersOnly !== true) {
      props.changeValue(input.value);
    } else if (!isComposing) {
      keepFontInput(input);
    }
  };

  onMount(() => {
    if (props.isSelectedAtStart === true) {
      inputRef?.focus();
      inputRef?.select();
    }
  });

  return (
    <label class={cn("NameField", props.class)}>
      <div
        class={cn("NameField--text", {
          "NameField--placeholder": isPlaceholderShown(),
        })}
      >
        <div style={{ transform: `translateX(${-scrollLeft()}px)` }}>
          <BigText>
            {isPlaceholderShown() ? props.placeholder : props.value}
          </BigText>
        </div>
      </div>
      <input
        aria-label={props.label}
        class="NameField--input"
        data-testid={props.testId}
        maxLength={props.maxLength}
        on:compositionend={(event) => {
          if (props.fontCharactersOnly === true) {
            keepFontInput(event.currentTarget);
          }
        }}
        on:keydown={(event) => {
          if (event.key === "Enter") {
            props.submit?.();
          }
        }}
        on:scroll={followScroll}
        onInput={(event) => {
          changeInput(event.currentTarget, event.isComposing);
          followScroll();
        }}
        ref={inputRef}
        spellcheck={false}
        type="text"
        value={props.value}
      />
    </label>
  );
}
