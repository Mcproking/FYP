from services.firebase_app import db

DEFAULT_SAMPLE_LIMIT = 20
MAX_SAMPLE_LIMIT = 200
MAX_SUBCOLLECTION_DEPTH = 2
MAX_PARENT_DOCS_FOR_SUBCOLLECTIONS = 3


def _describe_value(value) -> str:
    if isinstance(value, dict):
        return "map"
    if isinstance(value, list):
        return "array"
    if value is None:
        return "null"
    return type(value).__name__


def _merge_field_types(fields: dict, doc_dict: dict) -> None:
    for key, value in doc_dict.items():
        fields.setdefault(key, set()).add(_describe_value(value))


def _merge_collection_descriptor(target: dict, source: dict, sample_limit: int) -> None:
    for key, types in source["fields"].items():
        merged_types = set(target["fields"].get(key, []))
        merged_types.update(types)
        target["fields"][key] = sorted(merged_types)

    target["sampledDocumentCount"] += source["sampledDocumentCount"]
    target["sampleDocumentIds"] = list(
        dict.fromkeys(target["sampleDocumentIds"] + source["sampleDocumentIds"])
    )[:sample_limit]

    for sub in source["subcollections"]:
        existing = next((s for s in target["subcollections"] if s["name"] == sub["name"]), None)
        if existing is None:
            target["subcollections"].append(sub)
        else:
            _merge_collection_descriptor(existing, sub, sample_limit)


class SchemaDebugManager:
    def _describe_collection(self, collection_ref, sample_limit: int, depth: int, current_uid: str | None) -> dict:
        docs = list(collection_ref.limit(sample_limit).stream())

        # Guarantee the requesting user's own document is inspected, so a mostly-empty
        # database (e.g. only the current user has signed up) still reveals the real
        # per-user subcollection structure instead of an empty sample.
        if depth == 0 and collection_ref.id == "users" and current_uid:
            if not any(doc.id == current_uid for doc in docs):
                own_doc = collection_ref.document(current_uid).get()
                if own_doc.exists:
                    docs.append(own_doc)

        fields: dict[str, set] = {}
        sample_ids: list[str] = []
        doc_count = 0

        for doc in docs:
            doc_count += 1
            sample_ids.append(doc.id)
            _merge_field_types(fields, doc.to_dict() or {})

        descriptor = {
            "name": collection_ref.id,
            "sampledDocumentCount": doc_count,
            "sampleDocumentIds": sample_ids,
            "fields": {key: sorted(types) for key, types in fields.items()},
            "subcollections": [],
        }

        if depth < MAX_SUBCOLLECTION_DEPTH:
            merged_subcollections: dict[str, dict] = {}

            for doc in docs[:MAX_PARENT_DOCS_FOR_SUBCOLLECTIONS]:
                for subcollection_ref in doc.reference.collections():
                    sub_descriptor = self._describe_collection(subcollection_ref, sample_limit, depth + 1, current_uid)
                    existing = merged_subcollections.get(subcollection_ref.id)
                    if existing is None:
                        merged_subcollections[subcollection_ref.id] = sub_descriptor
                    else:
                        _merge_collection_descriptor(existing, sub_descriptor, sample_limit)

            descriptor["subcollections"] = sorted(merged_subcollections.values(), key=lambda entry: entry["name"])

        return descriptor

    def list_schema(self, sample_limit: int = DEFAULT_SAMPLE_LIMIT, current_uid: str | None = None):
        sample_limit = max(1, min(sample_limit, MAX_SAMPLE_LIMIT))

        collections = [
            self._describe_collection(collection_ref, sample_limit, 0, current_uid)
            for collection_ref in db.collections()
        ]
        collections.sort(key=lambda entry: entry["name"])
        return collections


schema_debug_manager = SchemaDebugManager()
