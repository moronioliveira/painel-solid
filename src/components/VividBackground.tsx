/** Fundo vivo do painel (estilos em globals.css). Decorativo: leitores de tela não o veem. */
export function VividBackground() {
  return (
    <div className="vivid-bg" aria-hidden>
      <span className="vivid-bg__glow vivid-bg__glow--a" />
      <span className="vivid-bg__glow vivid-bg__glow--b" />
      <span className="vivid-bg__glow vivid-bg__glow--c" />
      <span className="vivid-bg__grid" />
    </div>
  );
}
