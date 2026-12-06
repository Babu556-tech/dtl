with open('BUILD/server/src/db/mongo-seed.js', 'r', encoding='utf-8') as f:
    text = f.read()

replacements = {
    "form: 'Tablet'": "form: 'tablet'",
    "form: 'Capsule'": "form: 'capsule'",
    "form: 'Inhaler'": "form: 'inhaler'",
    "form: 'Powder'": "form: 'other'"
}

for k, v in replacements.items():
    text = text.replace(k, v)

with open('BUILD/server/src/db/mongo-seed.js', 'w', encoding='utf-8') as f:
    f.write(text)

print("Fixed all form values in mongo-seed.js!")

