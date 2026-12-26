from sqlalchemy import select
from sqlalchemy.orm import Session
 
from src.models.document_model import Document
 
 
class DocumentRepository:
 
    def __init__(self, db: Session):
        self.db = db
 
    def create_document(
        self,
        document_name: str,
        document_description: str,
        uploaded_by: int,
    ) -> Document:
 
        document = Document(
            document_name=document_name,
            document_description=document_description,
            uploaded_by=uploaded_by,
            document_status="Processing",
        )
 
        self.db.add(document)
        self.db.commit()
        self.db.refresh(document)
 
        return document
 
    def get_by_id(self, document_id: int) -> Document | None:
        return self.db.get(Document, document_id)
 
    def get_all(self) -> list[Document]:
 
        statement = select(Document).order_by(Document.uploaded_at.desc())
 
        return list(self.db.scalars(statement).all())
 
    def update_blob_details(
        self,
        document: Document,
        blob_details: dict,
    ) -> Document:
 
        document.document_blob_name = blob_details["blob_name"]
        document.document_hosted_url = blob_details["hosted_url"]
        document.document_size = blob_details["size_bytes"]
        document.document_container_name = blob_details["container_name"]
 
        self.db.commit()
        self.db.refresh(document)
 
        return document
 
    def update_status(
        self,
        document: Document,
        status: str,
    ) -> Document:
 
        document.document_status = status
 
        self.db.commit()
        self.db.refresh(document)
 
        return document
 
    def delete_document(self, document: Document):
 
        self.db.delete(document)
        self.db.commit()
 
    def get_by_name(self, document_name: str) -> Document | None:
        statement = select(Document).where(Document.document_name == document_name)
        return self.db.scalar(statement)
 