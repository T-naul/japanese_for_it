import base64
import hashlib
import json

from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad


PUBLIC_KEY = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAk+47ErEUkqhTJY8YdQ7jkYLe1WXhSsAwl/uWudmHuRMiFodTmd3R7xrQh3dYYTIlMFFn//mINIm8LdCJ2lIS1M6aXUyVS4OI551IS8Musrd2E8cGQDofixcxll/dspL+li15jXD4ktgQaHESvbedA9ppBrMLoetBD2p+gCKXfD8Rnrf/uFNIxJyW4WJJTns4JrbcWojy1JfVP91cs+61ScIPJN1RzMiM8rqL8lBF+AgEjEsOkUTStn0ELKzlOAyl+h81xw1PIFHGLNhTs+GcuQMQyXJrPTQrQsqBlm0LvxUl79ZhzesAxeNWfGQA+V95pKMyaMCuj5QbprID73858wIDAQAB"


def decrypt_response(encrypted_data):
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        PUBLIC_KEY.encode("utf-8"),
        b"mazii-search-v3",
        10000,
        dklen=48
    )

    aes_key = derived[:32]

    iv_base64, ciphertext_base64 = encrypted_data.split(":", 1)

    iv = base64.b64decode(iv_base64)
    ciphertext = base64.b64decode(ciphertext_base64)

    cipher = AES.new(aes_key, AES.MODE_CBC, iv)

    plaintext = unpad(
        cipher.decrypt(ciphertext),
        AES.block_size
    )

    return json.loads(plaintext.decode("utf-8"))
