import { signTextLimit } from "../../helpers/signText";
import NameField from "../NameField/NameField";

interface IProps {
  changeValue: (text: string) => void;
  testId: string;
  value: string;
}

// The field draws the text with the bitmap font, so it takes only the
// characters of the font, as the plan keeps them (signText).
export default function SignTextField(props: IProps) {
  return (
    <NameField
      changeValue={(text) => {
        props.changeValue(text);
      }}
      fontCharactersOnly
      label="Sign text"
      maxLength={signTextLimit}
      placeholder="Sign text"
      testId={props.testId}
      value={props.value}
    />
  );
}
