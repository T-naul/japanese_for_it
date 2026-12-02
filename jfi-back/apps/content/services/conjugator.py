import re
from typing import Optional


# Thứ tự:
# 0=dict ending, 1=past, 2=negative, 3=polite stem,
# 4=te, 5=potential, 6=passive, 7=causative,
# 8=conditional, 9=imperative, 10=volitional.

CONJUGATION_RULES = {
    "vs": [
        "する", "した", "しない", "し", "して",
        "できる", "される", "させる",
        "すれば", "しろ", "しよう",
    ],
    "vk": [
        "来る", "きた", "こない", "き", "きて",
        "こられる", "こられる", "こさせる",
        "くれば", "こい", "こよう",
    ],
    "v5u": [
        "う", "った", "わない", "い", "って",
        "える", "われる", "わせる",
        "えば", "え", "おう",
    ],
    "v5u-s": [
        "う", "うた", "わない", "い", "うて",
        "える", "われる", "わせる",
        "えば", "え", "おう",
    ],
    "v5k": [
        "く", "いた", "かない", "き", "いて",
        "ける", "かれる", "かせる",
        "けば", "け", "こう",
    ],
    "v5k-s": [
        "く", "った", "かない", "き", "って",
        "ける", "かれる", "かせる",
        "けば", "け", "こう",
    ],
    "v5g": [
        "ぐ", "いだ", "がない", "ぎ", "いで",
        "げる", "がれる", "がせる",
        "げば", "げ", "ごう",
    ],
    "v5s": [
        "す", "した", "さない", "し", "して",
        "せる", "される", "させる",
        "せば", "せ", "そう",
    ],
    "v5t": [
        "つ", "った", "たない", "ち", "って",
        "てる", "たれる", "たせる",
        "てば", "て", "とう",
    ],
    "v5n": [
        "ぬ", "んだ", "なない", "に", "んで",
        "ねる", "なれる", "なせる",
        "ねば", "ね", "のう",
    ],
    "v5b": [
        "ぶ", "んだ", "ばない", "び", "んで",
        "べる", "ばれる", "ばせる",
        "べば", "べ", "ぼう",
    ],
    "v5m": [
        "む", "んだ", "まない", "み", "んで",
        "める", "まれる", "ませる",
        "めば", "め", "もう",
    ],
    "v5r": [
        "る", "った", "らない", "り", "って",
        "れる", "られる", "らせる",
        "れば", "れ", "ろう",
    ],
    "v5r-i": [
        "る", "った", "", "り", "って",
        "ありえる", "", "らせる",
        "れば", "れる", "ろう",
    ],
    "v5aru": [
        "る", "った", "らない", "い", "って",
        "りえる", "", "",
        "", "い", "",
    ],
    "v1": [
        "る", "た", "ない", "-", "て",
        "られる", "られる", "させる",
        "れば", "ろ", "よう",
    ],
}


class JapaneseVerbConjugator:
    """
    Port logic chia động từ từ file JavaScript của Mazii.

    Input:
        word: từ dạng kanji/kana, ví dụ 食べる
        phonetic: cách đọc, ví dụ たべる
        kind: loại động từ, ví dụ v1, v5u, vs, vk

    Output:
        Dictionary chứa các dạng chia.
    """

    @staticmethod
    def normalize_phonetic(phonetic: Optional[str]) -> str:
        if not phonetic:
            return ""

        return phonetic.replace("「", "").replace("」", "").split(" ")[0]

    @staticmethod
    def apply_rule(word: str, replacement: str, ending: str):
        if not replacement:
            return None

        return re.sub(
            re.escape(ending),
            lambda _: replacement,
            word,
            count=1,
        )

    @staticmethod
    def _item(word: str, name: str) -> dict:
        return {
            "word": word,
            "name": name,
        }

    @classmethod
    def conjugate(
        cls,
        word: str,
        phonetic: str,
        kind: str,
    ) -> Optional[dict]:

        rules = CONJUGATION_RULES.get(kind)

        if not rules:
            return None

        phonetic = cls.normalize_phonetic(phonetic)

        # Mazii: nếu word không chứa dictionary ending,
        # tự thêm ending vào word.
        ending = rules[0]

        if ending not in word:
            word = word + ending
            phonetic = phonetic + ending if phonetic else word

        base_word = word

        # Xử lý đặc biệt cho kuru.
        if kind == "vk" and "くる" in word:
            base_word = word.replace("くる", "来る")

        # Mazii ghép cả kanji và cách đọc nếu chúng khác nhau.
        if phonetic and word != phonetic:
            base_word = base_word + "/" + phonetic

        ending_pattern = ending + "$"

        result = {
            "base": cls._item(base_word, "dict"),
            "past": cls._item(
                cls.apply_rule(word, rules[1], ending_pattern) or "",
                "past",
            ),
            "negative": cls._item(
                (
                    cls.apply_rule(word, rules[2], ending_pattern) or ""
                    if rules[2]
                    else (
                        word.replace("する", "しない")
                        if "する" in word
                        else (
                            word.replace("くる", "こない")
                            if "くる" in word
                            else ""
                        )
                    )
                ),
                "negative",
            ),
        }

        # Thể lịch sự.
        if rules[3] == "-":
            polite_word = re.sub(
                ending_pattern,
                "",
                word,
                count=1,
            ) + "ます"
        else:
            polite_word = (
                cls.apply_rule(word, rules[3], ending_pattern) or ""
            ) + "ます"

        result["polite"] = cls._item(polite_word, "polite")

        # Những dạng chỉ được tạo nếu bảng có rule tương ứng.
        optional_forms = [
            (4, "te", "te"),
            (5, "potential", "ability"),
            (6, "passive", "passive"),
            (7, "causative", "command"),
            (8, "conditional", "conditions"),
            (9, "imperative", "imperative"),
            (10, "volitional", "will"),
        ]

        for index, key, name in optional_forms:
            if rules[index]:
                value = cls.apply_rule(
                    word,
                    rules[index],
                    ending_pattern,
                ) or ""

                result[key] = cls._item(value, name)

        # Thể sai khiến bị động.
        if rules[6] and rules[7]:
            causative = result.get("causative", {}).get("word", "")

            v1_ending = CONJUGATION_RULES["v1"][0]
            causative_passive = re.sub(
                re.escape(v1_ending) + "$",
                "られる",
                causative,
                count=1,
            )

            result["cau_pass"] = cls._item(
                causative_passive,
                "passive_command",
            )

        # Thể cấm đoán.
        if kind == "vk" and "来る" in word:
            prohibition = word.replace("来る", "くるな")
        else:
            prohibition = word + "な"

        result["prohibition"] = cls._item(
            prohibition,
            "prohibition",
        )

        return result
