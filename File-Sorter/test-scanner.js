import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Minimal PNG writer with custom text chunk
function createMockComfyPng(filePath, modelName) {
  const chunks = [];

  // 1. Signature
  chunks.push(Buffer.from('89504e470d0a1a0a', 'hex'));

  // 2. IHDR Chunk (Length=13)
  const ihdrData = Buffer.from('00000001000000010802000000', 'hex');
  const ihdr = Buffer.alloc(8 + 13 + 4);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write('IHDR', 4);
  ihdrData.copy(ihdr, 8);
  ihdr.writeUInt32BE(0, 8 + 13); // Dummy CRC
  chunks.push(ihdr);

  // 3. tEXt Chunk containing ComfyUI prompt JSON
  const jsonPrompt = JSON.stringify({
    "1": {
      "inputs": {
        "ckpt_name": `${modelName}.safetensors`
      },
      "class_type": "CheckpointLoaderSimple"
    }
  });

  const textPayload = Buffer.concat([
    Buffer.from('prompt\0', 'utf8'),
    Buffer.from(jsonPrompt, 'utf8')
  ]);

  const textChunk = Buffer.alloc(8 + textPayload.length + 4);
  textChunk.writeUInt32BE(textPayload.length, 0);
  textChunk.write('tEXt', 4);
  textPayload.copy(textChunk, 8);
  textChunk.writeUInt32BE(0, 8 + textPayload.length); // Dummy CRC
  chunks.push(textChunk);

  // 4. IEND Chunk (Length=0)
  const iend = Buffer.alloc(8 + 4);
  iend.writeUInt32BE(0, 0);
  iend.write('IEND', 4);
  iend.writeUInt32BE(0, 8); // Dummy CRC
  chunks.push(iend);

  const pngBuffer = Buffer.concat(chunks);
  fs.writeFileSync(filePath, pngBuffer);
  console.log(`Created mock ComfyUI PNG at ${filePath} using model ${modelName}`);
}

// Check if our png extraction code from server.js works exactly
function extractComfyModelFromPng(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const sig = Buffer.alloc(8);
    fs.readSync(fd, sig, 0, 8, 0);
    if (sig.toString('hex') !== '89504e470d0a1a0a') {
      return null;
    }

    let offset = 8;
    const fileStats = fs.fstatSync(fd);
    
    while (offset < fileStats.size) {
      const headerBuf = Buffer.alloc(8);
      const readBytes = fs.readSync(fd, headerBuf, 0, 8, offset);
      if (readBytes < 8) break;

      const chunkLength = headerBuf.readUInt32BE(0);
      const chunkType = headerBuf.toString('ascii', 4, 8);

      if (chunkType === 'IEND') break;
      if (chunkType === 'IDAT') break;

      if (chunkType === 'tEXt' || chunkType === 'iTXt') {
        const dataBuf = Buffer.alloc(chunkLength);
        fs.readSync(fd, dataBuf, 0, chunkLength, offset + 8);

        let keywordEnd = 0;
        while (keywordEnd < dataBuf.length && dataBuf[keywordEnd] !== 0) {
          keywordEnd++;
        }

        const keyword = dataBuf.toString('ascii', 0, keywordEnd);
        if (keyword === 'prompt') {
          let text = '';
          if (chunkType === 'tEXt') {
            text = dataBuf.toString('utf8', keywordEnd + 1);
          } else {
            // iTXt
            const compressionFlag = dataBuf[keywordEnd + 1];
            const compressionMethod = dataBuf[keywordEnd + 2];
            
            let langEnd = keywordEnd + 3;
            while (langEnd < dataBuf.length && dataBuf[langEnd] !== 0) {
              langEnd++;
            }
            
            let transEnd = langEnd + 1;
            while (transEnd < dataBuf.length && dataBuf[transEnd] !== 0) {
              transEnd++;
            }

            const textStart = transEnd + 1;
            const textBuffer = dataBuf.subarray(textStart);

            if (compressionFlag === 1) {
              text = zlib.inflateSync(textBuffer).toString('utf8');
            } else {
              text = textBuffer.toString('utf8');
            }
          }

          if (text) {
            try {
              const promptJson = JSON.parse(text);
              for (const key in promptJson) {
                const node = promptJson[key];
                if (node.inputs && node.inputs.ckpt_name) {
                  const ckpt = node.inputs.ckpt_name;
                  const ext = path.extname(ckpt);
                  return ext ? ckpt.slice(0, -ext.length) : ckpt;
                }
              }
            } catch (e) {}
          }
        }
      }

      offset += 8 + chunkLength + 4;
    }
  } catch (err) {
    console.error('Error parsing PNG:', err);
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch (e) {}
    }
  }
  return null;
}

// Test flow
const testSandboxDir = './test-sandbox';
if (!fs.existsSync(testSandboxDir)) {
  fs.mkdirSync(testSandboxDir);
}

const mockFile = path.join(testSandboxDir, 'comfy-generated-art.png');
createMockComfyPng(mockFile, 'sd_xl_base_1.0');

const extractedModel = extractComfyModelFromPng(mockFile);
console.log('------------------------------------------------');
console.log('EXPECTED MODEL: sd_xl_base_1.0');
console.log('EXTRACTED MODEL:', extractedModel);
console.log('------------------------------------------------');

if (extractedModel === 'sd_xl_base_1.0') {
  console.log('TEST PASSED! ComfyUI PNG model metadata extraction is working perfectly.');
  process.exit(0);
} else {
  console.error('TEST FAILED! Extracted model mismatch.');
  process.exit(1);
}
