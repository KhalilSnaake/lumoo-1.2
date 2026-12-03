<?php

namespace App\Http\Resources;

use App\Support\PublicImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\User */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role,
            'avatar' => PublicImage::forRequest($this->avatar),
            'blocked' => $this->blocked,
            'address' => $this->address,
            'city' => $this->city,
            'gps_lat' => $this->gps_lat,
            'gps_lng' => $this->gps_lng,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
