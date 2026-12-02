
function FuriganaText({ text }: { text: string }) {
    // Tách các đoạn dạng "漢字[かな]" hoặc "漢字(かな)"
    const parts = text.split(/(\S+?(?:\[[^\]]+?\]|\([^)]+?\)))/g);

    return (
        <>
            {parts.map((part, i) => {
                const match = part.match(/^(\S+?)(?:\[([^\]]+?)\]|\(([^)]+?)\))$/);

                if (match) {
                    const [, kanji, bracketReading, parenthesisReading] = match;
                    const reading = bracketReading || parenthesisReading;

                    return (
                        <ruby key={i}>
                            {kanji}
                            <rt>{reading}</rt>
                        </ruby>
                    );
                }

                return <span key={i}>{part}</span>;
            })}
        </>
    );
}

export { FuriganaText };
