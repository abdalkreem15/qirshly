import {
	MAX_CONTACT_ATTACHMENT_BYTES,
	type ContactAttachmentMimeType
} from '#lib/contact-attachment.js';
import {
	isSupportedContactAttachmentDeclaredMime,
	validateContactAttachmentBytes
} from '#lib/server/image-content.js';

export interface ValidatedContactAttachment {
	mimeType: ContactAttachmentMimeType;
	byteSize: number;
	/** Base64-encoded bytes. */
	data: string;
}

export type ContactAttachmentValidationResult =
	| { ok: true; attachment: ValidatedContactAttachment }
	| {
			ok: false;
			errorCode:
				| 'contact.errors.attachmentUnsupported'
				| 'contact.errors.attachmentTooLarge'
				| 'contact.errors.attachmentEmpty';
	  };

export const validateContactAttachmentFile = async (
	file: File
): Promise<ContactAttachmentValidationResult> => {
	if (file.size === 0) {
		return { ok: false, errorCode: 'contact.errors.attachmentEmpty' };
	}
	if (file.size > MAX_CONTACT_ATTACHMENT_BYTES) {
		return { ok: false, errorCode: 'contact.errors.attachmentTooLarge' };
	}
	if (!isSupportedContactAttachmentDeclaredMime(file.type)) {
		return { ok: false, errorCode: 'contact.errors.attachmentUnsupported' };
	}

	let bytes: Uint8Array;
	try {
		bytes = new Uint8Array(await file.arrayBuffer());
	} catch {
		return { ok: false, errorCode: 'contact.errors.attachmentUnsupported' };
	}

	if (bytes.byteLength === 0) {
		return { ok: false, errorCode: 'contact.errors.attachmentEmpty' };
	}
	if (bytes.byteLength > MAX_CONTACT_ATTACHMENT_BYTES) {
		return { ok: false, errorCode: 'contact.errors.attachmentTooLarge' };
	}

	const mimeType = validateContactAttachmentBytes(bytes, file.type);
	if (!mimeType) {
		return { ok: false, errorCode: 'contact.errors.attachmentUnsupported' };
	}

	return {
		ok: true,
		attachment: {
			mimeType,
			byteSize: bytes.byteLength,
			data: Buffer.from(bytes).toString('base64')
		}
	};
};

export const validateContactAttachmentBase64 = (
	base64: string,
	declaredMime?: string | null
): ContactAttachmentValidationResult => {
	if (base64.length === 0) {
		return { ok: false, errorCode: 'contact.errors.attachmentEmpty' };
	}
	if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
		return { ok: false, errorCode: 'contact.errors.attachmentUnsupported' };
	}
	let bytes: Uint8Array;
	try {
		bytes = new Uint8Array(Buffer.from(base64, 'base64'));
	} catch {
		return { ok: false, errorCode: 'contact.errors.attachmentUnsupported' };
	}
	if (bytes.byteLength === 0) {
		return { ok: false, errorCode: 'contact.errors.attachmentEmpty' };
	}
	if (bytes.byteLength > MAX_CONTACT_ATTACHMENT_BYTES) {
		return { ok: false, errorCode: 'contact.errors.attachmentTooLarge' };
	}

	const mimeType = validateContactAttachmentBytes(bytes, declaredMime);
	if (!mimeType) {
		return { ok: false, errorCode: 'contact.errors.attachmentUnsupported' };
	}

	return {
		ok: true,
		attachment: {
			mimeType,
			byteSize: bytes.byteLength,
			data: Buffer.from(bytes).toString('base64')
		}
	};
};
