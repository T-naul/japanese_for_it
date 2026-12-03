from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.content.models.commons import Tag, TagCategory
from apps.content.models.grammar import Grammar


class TagAPITestCase(APITestCase):
    def setUp(self):
        admin = get_user_model().objects.create_superuser(
            username="tag-admin",
            password="admin-password",
            email="tag-admin@example.com",
        )
        self.client.force_authenticate(admin)

    def test_tag_category_crud(self):
        collection_url = "/api/content/tag-categories/"
        response = self.client.post(
            collection_url,
            {
                "name": "JLPT",
                "slug": "jlpt",
                "description": "JLPT level",
                "is_single_select": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        category_id = response.data["id"]
        detail_url = f"{collection_url}{category_id}/"

        response = self.client.get(collection_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["id"], category_id)

        response = self.client.get(detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "JLPT")

        response = self.client.patch(
            detail_url,
            {"description": "JLPT levels"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["description"], "JLPT levels")

        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(TagCategory.objects.filter(id=category_id).exists())

    def test_tag_crud_and_category_protection(self):
        category = TagCategory.objects.create(name="JLPT", slug="jlpt")
        collection_url = "/api/content/tags/"
        response = self.client.post(
            collection_url,
            {
                "name": "N3",
                "slug": "n3",
                "category_id": str(category.id),
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        tag_id = response.data["id"]
        detail_url = f"{collection_url}{tag_id}/"
        self.assertEqual(response.data["category"]["id"], str(category.id))

        response = self.client.get(collection_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["id"], tag_id)

        response = self.client.get(detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["slug"], "n3")

        response = self.client.patch(
            detail_url,
            {"name": "JLPT N3"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "JLPT N3")

        response = self.client.delete(f"/api/content/tag-categories/{category.id}/")
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(TagCategory.objects.filter(id=category.id).exists())

        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Tag.objects.filter(id=tag_id).exists())

    def test_grammar_create_and_update_tags(self):
        category = TagCategory.objects.create(name="Level", slug="level")
        first_tag = Tag.objects.create(
            category=category,
            name="N3",
            slug="n3",
        )
        second_tag = Tag.objects.create(
            category=category,
            name="N2",
            slug="n2",
        )

        response = self.client.post(
            "/api/content/grammars/",
            {
                "pattern": "～に沿って",
                "meaning": "Theo",
                "tag_ids": [str(first_tag.id)],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        grammar_id = response.data["id"]
        self.assertEqual([tag["id"] for tag in response.data["tags"]], [str(first_tag.id)])

        response = self.client.patch(
            f"/api/content/grammars/{grammar_id}/",
            {"tag_ids": [str(second_tag.id)]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([tag["id"] for tag in response.data["tags"]], [str(second_tag.id)])
        self.assertEqual(
            list(Grammar.objects.get(id=grammar_id).tags.values_list("id", flat=True)),
            [second_tag.id],
        )

    def test_grammar_create_and_update_synonyms(self):
        first_synonym = Grammar.objects.create(
            pattern="～に沿って",
            meaning="Theo",
        )
        second_synonym = Grammar.objects.create(
            pattern="～に従って",
            meaning="Theo",
        )

        response = self.client.post(
            "/api/content/grammars/",
            {
                "pattern": "～に基づいて",
                "meaning": "Dựa trên",
                "synonyms": [str(first_synonym.id)],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        grammar_id = response.data["id"]
        self.assertEqual(
            [str(synonym_id) for synonym_id in response.data["synonyms"]],
            [str(first_synonym.id)],
        )
        self.assertEqual(
            response.data["synonyms_detail"],
            [
                {
                    "id": str(first_synonym.id),
                    "pattern": first_synonym.pattern,
                    "meaning": first_synonym.meaning,
                    "pattern_with_furigana": first_synonym.pattern_with_furigana,
                }
            ],
        )
        linked_synonym_ids = [
            str(synonym_id)
            for synonym_id in first_synonym.synonyms.values_list("id", flat=True)
        ]
        self.assertIn(str(grammar_id), linked_synonym_ids)

        detail_url = f"/api/content/grammars/{grammar_id}/"
        response = self.client.patch(
            detail_url,
            {"synonyms": [str(grammar_id)]},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.patch(
            detail_url,
            {"meaning": "Dựa vào"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [str(synonym_id) for synonym_id in response.data["synonyms"]],
            [str(first_synonym.id)],
        )

        response = self.client.patch(
            detail_url,
            {"synonyms": [str(second_synonym.id)]},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [str(synonym_id) for synonym_id in response.data["synonyms"]],
            [str(second_synonym.id)],
        )
        self.assertEqual(response.data["synonyms_detail"][0]["id"], str(second_synonym.id))

        response = self.client.patch(
            detail_url,
            {"synonyms": []},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["synonyms"], [])
        self.assertEqual(response.data["synonyms_detail"], [])
