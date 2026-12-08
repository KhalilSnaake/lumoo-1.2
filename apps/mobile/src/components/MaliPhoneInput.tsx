import { PhoneInput, type PhoneInputProps } from "./PhoneInput";

/** Numéro malien seulement (+223), pour les numéros qui doivent être maliens (mobile money). */
export function MaliPhoneInput(props: Omit<PhoneInputProps, "international">) {
  return <PhoneInput {...props} international={false} />;
}
