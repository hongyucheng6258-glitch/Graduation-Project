"""Run from web/ai-service with python -m unittest discover -s tests."""
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from qdrant_client.http.exceptions import UnexpectedResponse
from app.errors import RagError
from app.vector_store import VectorStore


def points(*entries):
    return SimpleNamespace(points=[SimpleNamespace(id=key, score=score) for key, score in entries])


class DualReadTest(unittest.TestCase):
    def setUp(self):
        with patch("app.vector_store.QdrantClient") as client:
            self.store = VectorStore("http://test", "py", 3, 0.4, 1.0, "local")
            self.query = client.return_value.query_points

    def test_rank_and_filter_both_collections(self):
        self.query.side_effect = [points(("b", 0.8), ("a", 0.7)), points(("c", 0.6), ("a", 0.9), ("d", 0.5))]
        self.assertEqual(self.store.search(7, 42, [0.1], False), ["a", "b", "c"])
        self.assertEqual([call.args[0] for call in self.query.call_args_list], ["py", "local"])
        for call in self.query.call_args_list:
            scope = call.kwargs["query_filter"]
            self.assertEqual(scope.must[0].match.value, 42)
            self.assertEqual(scope.should[1].must[1].match.value, 7)

    def test_empty_python_collection_and_existing_local_index(self):
        self.query.side_effect = [UnexpectedResponse(404, "missing", b"", {}), points(("local-id", 0.79))]
        self.assertEqual(self.store.search(0, None, [0.1], True), ["local-id"])
        for call in self.query.call_args_list:
            self.assertEqual(call.kwargs["query_filter"].must[0].match.value, "ADMIN")

    def test_failed_read_is_not_empty_result(self):
        self.query.side_effect = UnexpectedResponse(500, "down", b"", {})
        with self.assertRaises(RagError):
            self.store.search(7, 42, [0.1], False)
