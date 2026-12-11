export const optionTextKey = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');

export function repeatedOptions(options) {
    const firstByText = new Map();
    for (const [index, option] of options.entries()) {
        const key = optionTextKey(option);
        if (!key) continue;
        if (firstByText.has(key)) return [firstByText.get(key), index];
        firstByText.set(key, index);
    }
    return null;
}
