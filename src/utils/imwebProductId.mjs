export function getImwebProductId(url) {
    // Imweb uses idx for both products and board posts.
    if (url.searchParams.has('bmode') || url.searchParams.get('t') === 'board') {
        return null;
    }
    return url.searchParams.get('idx') || null;
}
