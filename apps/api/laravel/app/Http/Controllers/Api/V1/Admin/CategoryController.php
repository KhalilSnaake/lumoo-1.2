<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CategoryController extends Controller
{
    public function store(Request $request): CategoryResource
    {
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:100']]);

        return new CategoryResource(Category::create($data));
    }

    public function update(Request $request, Category $category): CategoryResource
    {
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:100']]);
        $category->update($data);

        return new CategoryResource($category);
    }

    /** Les produits de la catégorie sont conservés, sans catégorie. */
    public function destroy(Category $category): Response
    {
        $category->delete();

        return response()->noContent();
    }
}
