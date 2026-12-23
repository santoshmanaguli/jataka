/** Three grahas circling the Sun of the Jataka mark. The words are read out, and stay visible if motion is turned off. */
export default function Loader({ text }: { text: string }) {
  return <div className="loader" role="status"><svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" className="o" /><circle cx="32" cy="32" r="20" className="o" /><circle cx="32" cy="32" r="12" className="o" /><circle cx="32" cy="32" r="5" className="sun" />
    <g className="g1"><circle cx="32" cy="20" r="2.4" /></g><g className="g2"><circle cx="32" cy="12" r="3.2" /></g><g className="g3"><circle cx="32" cy="3" r="2.8" /></g></svg><span>{text}</span></div>;
}
