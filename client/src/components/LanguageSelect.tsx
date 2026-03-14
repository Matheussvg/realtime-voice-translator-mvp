import { LANGUAGE_OPTIONS, type SupportedLanguage } from "../types/language";

interface LanguageSelectProps {
  value: SupportedLanguage;
  onChange: (value: SupportedLanguage) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
}

export const LanguageSelect = ({
  value,
  onChange,
  disabled = false,
  label = "Idioma",
  description = "Escolha o idioma usado por voce na chamada."
}: LanguageSelectProps) => (
  <section className="language-picker" aria-label={label}>
    <div className="language-picker__header">
      <span className="field-label">{label}</span>
      <p>{description}</p>
    </div>

    <div className="language-grid" role="radiogroup" aria-label={label}>
      {LANGUAGE_OPTIONS.map((option) => {
        const selected = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`language-card${selected ? " is-selected" : ""}`}
            disabled={disabled}
            onClick={() => onChange(option.value)}
          >
            <span className="language-card__code">{option.value}</span>
            <strong>{option.label}</strong>
            <span className="language-card__hint">
              {option.value === "pt-BR" ? "Escuta e traduz em portugues." : "Listens and translates in English."}
            </span>
          </button>
        );
      })}
    </div>
  </section>
);
