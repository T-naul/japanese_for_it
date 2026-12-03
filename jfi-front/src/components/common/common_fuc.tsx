function FuriganaText({ text }: { text: string }) {
    // Chỉ bắt chuỗi Hán tự (CJK + 々) ngay trước (đọc) hoặc [đọc]
    const regex = /([\u4E00-\u9FFF\u3005]+)(?:\[([^\]]+)\]|\(([^)]+)\))/g;

    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let key = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        const [full, kanji, bracketReading, parenReading] = match;
        const reading = bracketReading || parenReading;

        // Phần chữ thường nằm trước cụm kanji(đọc) này
        if (match.index > lastIndex) {
            nodes.push(
                <span key={key++}>{text.slice(lastIndex, match.index)}</span>
            );
        }

        nodes.push(
            <ruby key={key++}>
                {kanji}
                <rt>{reading}</rt>
            </ruby>
        );

        lastIndex = match.index + full.length;
    }

    // Phần chữ thường còn lại sau cụm cuối cùng
    if (lastIndex < text.length) {
        nodes.push(<span key={key++}>{text.slice(lastIndex)}</span>);
    }

    return <>{nodes}</>;
}

export { FuriganaText };