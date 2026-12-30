type Slider = Pick<HTMLInputElement, 'min' | 'max' | 'value'>;

/** How far along a slider is, 0 to 1: where its fill ends (styles/home.css). */
export const along = ({ min, max, value }: Record<keyof Slider, unknown>) =>
  (Number(value) - Number(min)) / (Number(max) - Number(min));

/** Moves the fill to the slider's value. Only Firefox can draw one itself. */
export function fillSlider(input: HTMLInputElement) {
  input.style.setProperty('--along', String(along(input)));
}
