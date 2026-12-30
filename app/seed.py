import json
from pathlib import Path

from sqlalchemy import inspect, select, text

from .main import (
    Base,
    Category,
    Product,
    ProductAddon,
    ProductAddonLink,
    ProductOption,
    SessionLocal,
    engine,
)


def _add_column_if_missing(table: str, column: str, ddl: str):
    inspector = inspect(engine)
    if table not in inspector.get_table_names():
        return
    columns = {c['name'] for c in inspector.get_columns(table)}
    if column in columns:
        return
    with engine.begin() as conn:
        conn.execute(text(ddl))


def ensure_category_image_column():
    _add_column_if_missing(
        'categories',
        'image',
        "ALTER TABLE categories ADD COLUMN image VARCHAR(500) NOT NULL DEFAULT ''",
    )


def ensure_order_item_option_column():
    _add_column_if_missing(
        'order_items',
        'option_label',
        "ALTER TABLE order_items ADD COLUMN option_label VARCHAR(200) NOT NULL DEFAULT ''",
    )


def ensure_order_user_column():
    _add_column_if_missing(
        'orders',
        'user_id',
        'ALTER TABLE orders ADD COLUMN user_id INTEGER NULL',
    )


def ensure_order_tracking_column():
    _add_column_if_missing(
        'orders',
        'tracking_number',
        "ALTER TABLE orders ADD COLUMN tracking_number VARCHAR(20) NOT NULL DEFAULT ''",
    )


def ensure_order_payment_id_column():
    _add_column_if_missing(
        'orders',
        'payment_id',
        "ALTER TABLE orders ADD COLUMN payment_id VARCHAR(80) NOT NULL DEFAULT ''",
    )


def ensure_product_description_column():
    _add_column_if_missing(
        'products',
        'description',
        "ALTER TABLE products ADD COLUMN description VARCHAR(5000) NOT NULL DEFAULT ''",
    )
    # widen legacy VARCHAR(300) so admin detail copy can be longer
    inspector = inspect(engine)
    if 'products' not in inspector.get_table_names():
        return
    cols = {c['name']: c for c in inspector.get_columns('products')}
    col = cols.get('description')
    if not col:
        return
    col_type = str(col.get('type') or '').upper()
    if 'TEXT' in col_type or 'CLOB' in col_type:
        return
    length = getattr(col.get('type'), 'length', None)
    if length and length >= 5000:
        return
    with engine.begin() as conn:
        dialect = engine.dialect.name
        if dialect == 'sqlite':
            return
        conn.execute(
            text("ALTER TABLE products MODIFY COLUMN description VARCHAR(5000) NOT NULL DEFAULT ''")
        )


def ensure_product_detail_images_column():
    inspector = inspect(engine)
    if 'products' not in inspector.get_table_names():
        return
    columns = {c['name'] for c in inspector.get_columns('products')}
    if 'detail_images' in columns:
        return
    with engine.begin() as conn:
        if engine.dialect.name == 'sqlite':
            conn.execute(text("ALTER TABLE products ADD COLUMN detail_images TEXT NOT NULL DEFAULT '[]'"))
        else:
            conn.execute(text('ALTER TABLE products ADD COLUMN detail_images TEXT NULL'))
            conn.execute(text("UPDATE products SET detail_images = '[]' WHERE detail_images IS NULL OR detail_images = ''"))


def ensure_user_admin_columns():
    _add_column_if_missing(
        'users',
        'note',
        "ALTER TABLE users ADD COLUMN note VARCHAR(2000) NOT NULL DEFAULT ''",
    )
    _add_column_if_missing(
        'users',
        'blocked',
        'ALTER TABLE users ADD COLUMN blocked BOOLEAN NOT NULL DEFAULT 0',
    )


def category_rows(catalog):
    rows = []
    # List order is the menu order; ids stay fixed because products reference them.
    for i, item in enumerate(catalog['categories'], 1):
        if isinstance(item, str):
            rows.append({'id': i, 'name': item, 'image': '', 'position': i})
        else:
            rows.append({'id': item.get('id', i), 'name': item['name'], 'image': item.get('image', ''), 'position': i})
    return rows


def sync_catalog_choices(session, product: Product, item: dict):
    """Replace a product's options and addons from catalog labels. Idempotent."""
    options = item.get('options') or []
    if options:
        rows = list(session.scalars(select(ProductOption).where(ProductOption.product_id == product.id)))
        by_label = {}
        for row in rows:
            by_label.setdefault(row.label, row)
        keep = set()
        first = None
        for index, opt in enumerate(options):
            label = str(opt['label']).strip()[:200]
            price = int(opt['price'])
            keep.add(label)
            row = by_label.get(label)
            if row is None:
                row = ProductOption(product_id=product.id, label=label, price=price, position=index, active=True)
                session.add(row)
                by_label[label] = row
            else:
                row.label = label
                row.price = price
                row.position = index
                row.active = True
            if first is None:
                first = row
        for row in rows:
            if row.label not in keep:
                row.active = False
        session.flush()
        if first is not None:
            product.option = first.label
            product.price = first.price

    if 'addons' not in item:
        return
    rows = list(session.scalars(select(ProductAddon).where(ProductAddon.product_id == product.id)))
    by_label = {}
    for row in rows:
        by_label.setdefault(row.label, row)
    keep = set()
    for index, addon in enumerate(item.get('addons') or []):
        label = str(addon['label']).strip()[:200]
        price = int(addon['price'])
        keep.add(label)
        row = by_label.get(label)
        if row is None:
            row = ProductAddon(product_id=product.id, label=label, price=price, position=index, active=True)
            session.add(row)
            by_label[label] = row
        else:
            row.label = label
            row.price = price
            row.position = index
            row.active = True
        session.flush()
        for link in session.scalars(select(ProductAddonLink).where(ProductAddonLink.addon_id == row.id)):
            session.delete(link)
    for row in rows:
        if row.label not in keep:
            row.active = False
    session.flush()


def ensure_product_options(session):
    products = list(session.scalars(select(Product)))
    for product in products:
        existing = list(
            session.scalars(
                select(ProductOption).where(
                    ProductOption.product_id == product.id,
                    ProductOption.active == True,
                )
            )
        )
        if existing:
            continue
        session.add(
            ProductOption(
                product_id=product.id,
                label=product.option or '기본',
                price=product.price,
                position=0,
                active=True,
            )
        )


def ensure_product_position_column():
    _add_column_if_missing(
        'products',
        'position',
        'ALTER TABLE products ADD COLUMN position INTEGER NOT NULL DEFAULT 0',
    )


def backfill_product_positions(session):
    products = list(session.scalars(select(Product)))
    if not products or any(int(p.position or 0) != 0 for p in products):
        return
    by_category = {}
    for product in products:
        by_category.setdefault(product.category_id, []).append(product)
    for rows in by_category.values():
        rows.sort(key=lambda p: p.id)
        for index, product in enumerate(rows):
            product.position = index


def ensure_shipping_columns():
    _add_column_if_missing(
        'products',
        'shipping_fee',
        'ALTER TABLE products ADD COLUMN shipping_fee INTEGER NOT NULL DEFAULT 3500',
    )
    _add_column_if_missing(
        'products',
        'shipping_unit_kg',
        'ALTER TABLE products ADD COLUMN shipping_unit_kg INTEGER NOT NULL DEFAULT 0',
    )
    _add_column_if_missing(
        'orders',
        'shipping_fee',
        'ALTER TABLE orders ADD COLUMN shipping_fee INTEGER NOT NULL DEFAULT 0',
    )


def main():
    Base.metadata.create_all(engine)
    ensure_category_image_column()
    ensure_order_item_option_column()
    ensure_order_user_column()
    ensure_order_tracking_column()
    ensure_order_payment_id_column()
    ensure_product_description_column()
    ensure_product_detail_images_column()
    ensure_product_position_column()
    ensure_user_admin_columns()
    ensure_shipping_columns()
    catalog = json.loads((Path(__file__).parents[1] / 'catalog.json').read_text(encoding='utf-8'))
    with SessionLocal() as session:
        for row in category_rows(catalog):
            existing = session.get(Category, row['id'])
            if existing:
                existing.name = row['name']
                existing.image = row['image']
                existing.position = row['position']
            else:
                session.add(Category(**row))
        session.flush()
        for item in catalog['products']:
            payload = {
                key: item[key]
                for key in ('id', 'category_id', 'name', 'option', 'price', 'image')
                if key in item
            }
            product = session.get(Product, item['id'])
            if product is None:
                product = Product(**payload)
                session.add(product)
                session.flush()
                siblings = list(
                    session.scalars(select(Product.position).where(Product.category_id == product.category_id))
                )
                product.position = (max([int(x or 0) for x in siblings], default=-1) + 1)
            if item.get('description'):
                product.description = item['description']
                session.add(product)
                session.flush()
            else:
                product.category_id = payload['category_id']
                product.name = payload['name']
                product.option = payload.get('option') or product.option
                product.price = payload['price']
                product.image = payload['image']
                if 'description' in item:
                    product.description = item.get('description') or ''
                product.active = True
            sync_catalog_choices(session, product, item)
        session.flush()
        ensure_product_options(session)
        backfill_product_positions(session)
        session.commit()


if __name__ == '__main__':
    main()
