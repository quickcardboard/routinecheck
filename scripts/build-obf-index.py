"""
Build public/obf-index.json: the Open Beauty Facts products the search box can
suggest (skin care, makeup and hair products that have an ingredient list).

Only brand, name and barcode are kept; the app fetches a product's ingredients
from Open Beauty Facts when it's picked. Data: Open Beauty Facts, ODbL.

Usage: python scripts/build-obf-index.py [beauty.parquet]   (needs: pip install duckdb)
"""
import json, os, sys, time, urllib.request

import duckdb

URL = 'https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/beauty.parquet'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'obf-index.json')

src = sys.argv[1] if len(sys.argv) > 1 else None
if not src:
    src = '/tmp/obf-beauty.parquet'
    urllib.request.urlretrieve(URL, src)

# Not skin, hair or makeup: left out of search.
OTHER = ('toothpaste|dentifrice|mouthwash|bain de bouche|deodorant|déodorant|antiperspirant|soap|savon|shower|douche|'
         'bath|dental|tooth|razor|shaving|rasage|perfume|eau de toilette|eau de parfum|baby|bébé|nail|ongle|hand wash|'
         'lessive|detergent|tampon|condom|intimate|intime|wipe|lingette|papier|toilet|pet care|pet shampoo|for dogs|for cats|'
         'chien|animaux|tierpflege|hund|katze|beaphar|incontinence|diaper|couche|sanitary|serviette hygi')
HAIR = 'hair|cheveu|shampoo|conditioner|après-shampo|haar|capelli|cabello'
COUNTRY = {'en:canada': 'CA', 'en:united-states': 'US', 'en:united-kingdom': 'UK', 'en:france': 'FR',
           'en:germany': 'DE', 'en:south-korea': 'KR', 'en:japan': 'JP'}

c = duckdb.connect()
c.sql(f"""
create table p as
select code,
  trim(split_part(brands, ',', 1)) as brand,
  coalesce(
    (select t.text from unnest(product_name) as x(t) where t.lang = 'en' and length(trim(t.text)) > 0 limit 1),
    (select t.text from unnest(product_name) as x(t) where t.lang = 'main' and length(trim(t.text)) > 0 limit 1),
    (select t.text from unnest(product_name) as x(t) where length(trim(t.text)) > 0 limit 1)) as name,
  exists(select 1 from unnest(ingredients_text) as x(t) where length(trim(t.text)) > 20) as has_ing,
  lower(coalesce(categories, '')) as cats,
  countries_tags as countries,
  coalesce(scans_n, 0) as scans
from read_parquet('{src}')
where not coalesce(obsolete, false) and code is not null
""")
rows = c.sql(f"""
select code, brand, trim(name) as name, cats, countries, scans from p
where has_ing and length(coalesce(brand, '')) > 0 and length(coalesce(name, '')) > 1
  and not regexp_matches(cats || ' ' || lower(name), '{OTHER}')
""").fetchall()

# One entry per brand + name: prefer products sold in Canada/US, then the most scanned.
best = {}
for code, brand, name, cats, countries, scans in rows:
    cc = [COUNTRY[t] for t in (countries or []) if t in COUNTRY]
    # Names in scripts our search can't match well (other than Korean/Japanese) are left out.
    if not any('a' <= ch.lower() <= 'z' for ch in name) and not ({'KR', 'JP'} & set(cc)):
        continue
    key = (brand.lower(), ' '.join(name.lower().split()))
    rank = (('CA' in cc) + ('US' in cc), scans)
    if key not in best or rank > best[key][0]:
        hair = any(w in cats + ' ' + name.lower() for w in HAIR.split('|'))
        best[key] = (rank, [code, brand, ' '.join(name.split()), ' '.join(cc[:3]) + (' h' if hair else '')])

items = sorted((v[1] for v in best.values()), key=lambda r: (r[1].lower(), r[2].lower()))
out = {'source': 'Open Beauty Facts (ODbL)', 'built': time.strftime('%Y-%m-%d'), 'fields': ['code', 'brand', 'name', 'tags'], 'products': items}
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print(f'{len(items)} products → {OUT} ({os.path.getsize(OUT) / 1e6:.1f} MB)')
