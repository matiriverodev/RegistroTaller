// Plano en perspectiva de la notebook. La pantalla y el teclado se dibujan
// en coordenadas locales para mantener la separación de las teclas y pistas.
export function Notebook() {
  return (
    <svg
      viewBox="0 0 480 228"
      aria-hidden="true"
      className="w-full"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
    >
      <defs>
        <pattern
          id="reticula"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="8" cy="8" r=".85" fill="currentColor" stroke="none" />
        </pattern>
        <pattern
          id="teclas"
          width="12"
          height="9"
          patternUnits="userSpaceOnUse"
        >
          <rect width="10" height="7" rx="1" />
        </pattern>
      </defs>
      <rect
        width="480"
        height="228"
        fill="url(#reticula)"
        stroke="none"
        opacity=".28"
      />
      <g opacity=".65">
        <path d="M0 117h76l24-24h38M0 125h80l24-24h23M480 60h-68l-22 22h-58M480 68h-64l-22 22h-45M480 164h-43l-28 28h-61M0 55h57l14 14h34" />
        {[
          [138, 93],
          [127, 101],
          [332, 82],
          [349, 90],
          [348, 192],
          [105, 69],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3" />
        ))}
      </g>
      <g transform="matrix(1 -.29 .19 1 120 67)" fill="var(--placa)">
        <rect x="-4" y="-1" width="184" height="105" rx="5" />
        <rect width="180" height="105" rx="5" strokeWidth="1.6" />
        <rect
          x="6"
          y="7"
          width="168"
          height="89"
          rx="1"
          fill="url(#reticula)"
        />
        <circle cx="90" cy="3.5" r="1" />
        <path d="M14 53h151M90 15v73" opacity=".35" strokeDasharray="3 3" />
        <path
          d="M15 53h26l6-8 6 16 8-8h12l7-31 11 58 9-40 7 13h18l5-8 6 8h28"
          fill="none"
          strokeWidth="2.3"
        />
      </g>
      <g transform="matrix(1 -.29 1 .50 140 172)" fill="var(--placa)">
        <path d="M0 0h180v74l-7 7H-7V7Z" />
        <rect width="180" height="74" rx="4" strokeWidth="1.6" />
        <rect
          x="12"
          y="6"
          width="156"
          height="36"
          fill="url(#teclas)"
          stroke="none"
        />
        <path d="M14 44h38v6H14zM55 44h70v6H55zM128 44h38v6h-38z" />
        <rect x="66" y="54" width="48" height="16" rx="2" />
      </g>
    </svg>
  );
}
