import asyncio

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from database_models import Base, Invoices, SalesTxn
from routes import documents


@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    Base.metadata.drop_all(engine)
    engine.dispose()


def test_invoice_list_excludes_pos_sales_but_keeps_manual_invoices(db, monkeypatch):
    manual_invoice = Invoices(
        document_number="INV-MANUAL",
        status="unpaid",
        subtotal="10.00",
        total_price="10.00",
        items="[]",
    )
    pos_invoice = Invoices(
        document_number="INV-POS",
        status="paid",
        subtotal="20.00",
        total_price="20.00",
        items="[]",
    )
    db.add_all([manual_invoice, pos_invoice])
    db.flush()
    db.add(SalesTxn(invoice_id=pos_invoice.id, item_id=1))
    db.commit()
    monkeypatch.setattr(
        documents.templates,
        "TemplateResponse",
        lambda request, template_name, context: context,
    )

    context = asyncio.run(
        documents.invoices_page(None, {"name": "Viewer"}, db)
    )

    assert context["documents"] == [manual_invoice]

    preview_context = asyncio.run(
        documents.print_invoice(manual_invoice.id, None, {"name": "Viewer"}, db)
    )
    assert len(preview_context["preview_items"]) == 1
    assert preview_context["preview_items"][0]["href"] == (
        f"/invoices/{manual_invoice.id}/print"
    )
    assert preview_context["preview_items"][0]["active"] is True
