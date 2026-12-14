// 문자열의 SHA-256 을 16진수로 돌려준다. 브라우저와 Node(서버) 모두 Web Crypto 를 쓴다.
export async function sha256Hex(text: string) {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
