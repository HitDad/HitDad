import {
  MAX_IMAGE_BYTES,
  detectImageMimeFromBytes,
  getBase64ByteLength,
  validateAndBuildImageDataUri,
} from '@/utils/image-upload';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const GIF_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

const toBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');

describe('image-upload utilities', () => {
  it('detects PNG, JPEG, and WebP magic bytes and rejects unsupported bytes', () => {
    expect(detectImageMimeFromBytes(PNG_BYTES)).toBe('image/png');
    expect(detectImageMimeFromBytes(JPEG_BYTES)).toBe('image/jpeg');
    expect(detectImageMimeFromBytes(WEBP_BYTES)).toBe('image/webp');
    expect(detectImageMimeFromBytes(GIF_BYTES)).toBeNull();
    expect(detectImageMimeFromBytes(new Uint8Array([0x01, 0x02]))).toBeNull();
  });

  it('computes exact decoded byte length for valid Base64 and returns 0 for invalid/empty', () => {
    expect(getBase64ByteLength(toBase64(new Uint8Array([1, 2, 3])))).toBe(3);
    expect(getBase64ByteLength(toBase64(new Uint8Array([1, 2])))).toBe(2);
    expect(getBase64ByteLength(toBase64(new Uint8Array([1])))).toBe(1);
    expect(getBase64ByteLength('')).toBe(0);
    expect(getBase64ByteLength('not-base64!')).toBe(0);
    expect(getBase64ByteLength('abc')).toBe(0);
  });

  it('accepts valid PNG, JPEG (including image/jpg alias), and WebP images', () => {
    const pngBase64 = toBase64(PNG_BYTES);
    expect(
      validateAndBuildImageDataUri({
        base64: pngBase64,
        mimeType: 'image/png',
        fileName: 'avatar.png',
      }),
    ).toEqual({
      ok: true,
      dataUri: `data:image/png;base64,${pngBase64}`,
      mimeType: 'image/png',
      byteLength: PNG_BYTES.byteLength,
    });

    const jpegBase64 = toBase64(JPEG_BYTES);
    expect(
      validateAndBuildImageDataUri({
        uri: `data:image/jpg;base64,${jpegBase64}`,
        mimeType: 'image/jpg',
      }),
    ).toEqual({
      ok: true,
      dataUri: `data:image/jpeg;base64,${jpegBase64}`,
      mimeType: 'image/jpeg',
      byteLength: JPEG_BYTES.byteLength,
    });

    const webpBase64 = toBase64(WEBP_BYTES);
    expect(
      validateAndBuildImageDataUri({
        base64: webpBase64,
        fileName: 'qr.webp',
      }),
    ).toEqual({
      ok: true,
      dataUri: `data:image/webp;base64,${webpBase64}`,
      mimeType: 'image/webp',
      byteLength: WEBP_BYTES.byteLength,
    });
  });

  it('rejects spoofed MIME/extension mismatches and unsupported file types', () => {
    const pngBase64 = toBase64(PNG_BYTES);

    expect(
      validateAndBuildImageDataUri({
        base64: pngBase64,
        fileName: 'fake.jpg',
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/không khớp/),
    });

    expect(
      validateAndBuildImageDataUri({
        base64: pngBase64,
        mimeType: 'image/jpeg',
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/không khớp/),
    });

    expect(
      validateAndBuildImageDataUri({
        base64: toBase64(GIF_BYTES),
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/PNG, JPEG hoặc WebP/),
    });

    expect(
      validateAndBuildImageDataUri({
        base64: Buffer.from('hello world', 'utf8').toString('base64'),
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/PNG, JPEG hoặc WebP/),
    });
  });

  it('accepts exact MAX_IMAGE_BYTES boundary and rejects oversized images', () => {
    const exactMax = new Uint8Array(MAX_IMAGE_BYTES);
    exactMax.set(PNG_BYTES, 0);
    expect(
      validateAndBuildImageDataUri({
        base64: toBase64(exactMax),
        mimeType: 'image/png',
        fileSize: MAX_IMAGE_BYTES,
      }),
    ).toMatchObject({
      ok: true,
      mimeType: 'image/png',
      byteLength: MAX_IMAGE_BYTES,
    });

    expect(
      validateAndBuildImageDataUri({
        base64: toBase64(PNG_BYTES),
        fileSize: MAX_IMAGE_BYTES + 1,
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/2 MB/),
    });

    const oversized = new Uint8Array(MAX_IMAGE_BYTES + 1);
    oversized.set(PNG_BYTES, 0);
    expect(
      validateAndBuildImageDataUri({
        base64: toBase64(oversized),
        mimeType: 'image/png',
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/2 MB/),
    });
  });

  it('handles data URIs passed in base64 field and strips embedded whitespace', () => {
    const pngBase64 = toBase64(PNG_BYTES);
    expect(
      validateAndBuildImageDataUri({
        base64: `data:image/png;base64,${pngBase64}`,
      }),
    ).toEqual({
      ok: true,
      dataUri: `data:image/png;base64,${pngBase64}`,
      mimeType: 'image/png',
      byteLength: PNG_BYTES.byteLength,
    });

    expect(
      validateAndBuildImageDataUri({
        base64: `data:image/jpeg;base64,${pngBase64}`,
      }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/không khớp/),
    });

    const withWhitespace = `${pngBase64.slice(0, 8)}\n  ${pngBase64.slice(8)}`;
    expect(
      validateAndBuildImageDataUri({
        base64: withWhitespace,
        mimeType: 'image/png',
      }),
    ).toEqual({
      ok: true,
      dataUri: `data:image/png;base64,${pngBase64}`,
      mimeType: 'image/png',
      byteLength: PNG_BYTES.byteLength,
    });
  });

  it('rejects missing or invalid Base64 payloads including non-zero padding bits', () => {
    expect(validateAndBuildImageDataUri({})).toEqual({
      ok: false,
      error: expect.stringMatching(/Không thể đọc dữ liệu ảnh/),
    });
    expect(validateAndBuildImageDataUri({ base64: '   ' })).toEqual({
      ok: false,
      error: expect.stringMatching(/Không thể đọc dữ liệu ảnh/),
    });
    expect(validateAndBuildImageDataUri({ base64: '###bad###' })).toEqual({
      ok: false,
      error: expect.stringMatching(/Base64 không hợp lệ/),
    });
    expect(validateAndBuildImageDataUri({ base64: 'AR==' })).toEqual({
      ok: false,
      error: expect.stringMatching(/Base64 không hợp lệ/),
    });
    expect(
      validateAndBuildImageDataUri({ uri: 'data:image/png,not-base64' }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/Base64 không hợp lệ/),
    });
    expect(
      validateAndBuildImageDataUri({ base64: 'data:image/png,not-base64' }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/Base64 không hợp lệ/),
    });
  });
});
